import cluster from 'node:cluster';
import os from 'node:os';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

const WORKER_COUNT = env.CLUSTER_WORKERS > 0 ? env.CLUSTER_WORKERS : (os.availableParallelism?.() ?? os.cpus().length);

/**
 * One container = one CPU-bound fleet. Scale out by adding replicas behind the load balancer; scale up with CLUSTER_WORKERS.
 * Total DB connections = replicas x workers x DB_POOL_MAX (see lib/prisma.ts).
 */
if (cluster.isPrimary && WORKER_COUNT > 1) {
  logger.info('primary_start', { workers: WORKER_COUNT, port: env.PORT });
  let stopping = false;
  for (let i = 0; i < WORKER_COUNT; i++) cluster.fork();

  cluster.on('exit', (worker, code, signal) => {
    if (stopping) return;
    logger.warn('worker_died', { pid: worker.process.pid, code, signal });
    setTimeout(() => cluster.fork(), 1000); // avoid a tight crash loop
  });

  const stop = () => {
    stopping = true;
    for (const w of Object.values(cluster.workers ?? {})) w?.process.kill('SIGTERM');
    setTimeout(() => process.exit(0), 12_000).unref();
    cluster.on('exit', () => {
      if (!Object.keys(cluster.workers ?? {}).length) process.exit(0);
    });
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} else {
  const { prisma, prismaRead } = await import('./lib/prisma.js');
  const { connectRedisQuick, disconnectRedis } = await import('./lib/redis.js');
  const { startMaintenanceLoop } = await import('./lib/maintenance.js');
  const { startSmsQueue, closeSmsQueue } = await import('./lib/smsQueue.js');

  const redisOk = await connectRedisQuick(2000);
  if (env.isProd && !redisOk) {
    logger.error('redis_required_in_production');
    process.exit(1);
  }
  if (redisOk && env.smsQueueEnabled) startSmsQueue();
  const { createApp } = await import('./app.js');
  const app = createApp();

  const server = app.listen(env.PORT, () => logger.info('listening', { port: env.PORT, env: env.NODE_ENV, pid: process.pid }));
  server.keepAliveTimeout = 65_000; // must exceed the load balancer idle timeout
  server.headersTimeout = 66_000;
  server.requestTimeout = 30_000;

  const stopMaintenance = startMaintenanceLoop();

  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    logger.info('shutdown', { signal, pid: process.pid });
    stopMaintenance();
    server.close(async () => {
      await closeSmsQueue().catch(() => undefined);
      await disconnectRedis().catch(() => undefined);
      if (prismaRead !== prisma) await prismaRead.$disconnect().catch(() => undefined);
      await prisma.$disconnect().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (e) => logger.error('unhandled_rejection', { err: String(e) }));
  process.on('uncaughtException', (e) => {
    logger.error('uncaught_exception', { err: e.stack || String(e) });
    shutdown('uncaughtException');
  });
}
