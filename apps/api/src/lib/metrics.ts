import type { NextFunction, Request, Response } from 'express';
import client from 'prom-client';
import { getDbPoolConfig } from './prisma.js';
import { getSmsQueueDepth } from './smsQueue.js';

const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'edunoxis_' });

const httpRequestCounter = new client.Counter({
  name: 'edunoxis_http_requests_total',
  help: 'Total HTTP requests processed',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'edunoxis_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

const dbPoolMaxGauge = new client.Gauge({
  name: 'edunoxis_db_pool_max_connections',
  help: 'Configured PostgreSQL pool size per worker',
  labelNames: ['replica_configured'],
  registers: [register],
});

const smsQueueGauge = new client.Gauge({
  name: 'edunoxis_sms_queue_jobs',
  help: 'Number of SMS notification jobs by state',
  labelNames: ['state'],
  registers: [register],
});

export function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/metrics' || req.path === '/health') return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const routePath =
      req.route?.path && req.baseUrl
        ? `${req.baseUrl}${req.route.path}`
        : req.baseUrl || req.path.split('?')[0];
    const status = String(res.statusCode);
    const seconds = Number(process.hrtime.bigint() - start) / 1_000_000_000;
    httpRequestCounter.inc({ method: req.method, route: routePath, status });
    httpRequestDuration.observe({ method: req.method, route: routePath, status }, seconds);
  });
  next();
}

export async function renderMetrics(): Promise<{ contentType: string; body: string }> {
  const pool = getDbPoolConfig();
  dbPoolMaxGauge.set({ replica_configured: String(pool.replicaConfigured) }, pool.poolMax);
  const depth = await getSmsQueueDepth();
  smsQueueGauge.set({ state: 'waiting' }, depth.waiting);
  smsQueueGauge.set({ state: 'active' }, depth.active);
  smsQueueGauge.set({ state: 'delayed' }, depth.delayed);
  smsQueueGauge.set({ state: 'failed' }, depth.failed);
  return {
    contentType: register.contentType,
    body: await register.metrics(),
  };
}
