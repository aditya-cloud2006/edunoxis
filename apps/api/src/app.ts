import crypto from 'node:crypto';
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit, { type Options } from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { env } from './config/env.js';
import { errorHandler } from './lib/errors.js';
import { prisma } from './lib/prisma.js';
import { getRedis } from './lib/redis.js';
import { logger } from './lib/logger.js';
import { metricsMiddleware, renderMetrics } from './lib/metrics.js';
import { safeEqualHex } from './lib/security.js';
import { publicRouter } from './routes/public.routes.js';
import { superRouter } from './routes/super.routes.js';
import { schoolRouter } from './routes/school.routes.js';
import { teacherRouter } from './routes/teacher.routes.js';
import { studentRouter } from './routes/student.routes.js';
import { filesRouter } from './routes/files.routes.js';
import { webhookRouter } from './routes/webhook.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Number of proxies in front of us (nginx = 1, Cloudflare + nginx = 2). Wrong values let clients spoof their IP.
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  // ---- Request id + structured access log ----
  app.use((req, res, next) => {
    const incoming = req.headers['x-request-id'];
    req.id = typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
    res.setHeader('X-Request-Id', req.id);
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      if (req.path === '/health' || req.path === '/metrics') return;
      logger.info('http', { reqId: req.id, method: req.method, path: req.path, status: res.statusCode, ms: Number((process.hrtime.bigint() - started) / 1_000_000n), ip: req.ip });
    });
    next();
  });
  app.use(metricsMiddleware);

  app.use(helmet());
  app.use(compression());
  app.use(
    cors({
      origin(origin, callback) {
        // Native mobile apps send no Origin; browsers must be on the allow-list. A refused origin simply gets no CORS headers (not a 500).
        callback(null, !origin || env.corsOriginList.includes(origin));
      },
      credentials: false,
      maxAge: 600,
    })
  );

  // ---- Health (cheap, unthrottled, no internals leaked) ----
  const redis = getRedis();
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      if (redis) {
        if (redis.status !== 'ready') throw new Error('redis not ready');
        await redis.ping();
      } else if (env.isProd) throw new Error('redis missing');
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'not_ready' });
    }
  });
  app.get('/metrics', async (req, res) => {
    const ip = (req.ip || '').replace(/^::ffff:/, '');
    const isLocal = ip === '127.0.0.1' || ip === '::1';
    if (env.METRICS_TOKEN) {
      const authHeader = req.headers.authorization;
      const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const headerTok = String(req.headers['x-metrics-token'] || '');
      const supplied = bearer || headerTok;
      if (!supplied || !safeEqualHex(supplied, env.METRICS_TOKEN)) {
        return res.status(403).json({ error: 'Forbidden', code: 'FORBIDDEN' });
      }
    } else if (env.isProd && !isLocal && !env.superAdminIps.includes(ip)) {
      return res.status(403).json({ error: 'Metrics restricted to internal network', code: 'IP_NOT_ALLOWED' });
    }
    const m = await renderMetrics();
    res.setHeader('Content-Type', m.contentType);
    return res.send(m.body);
  });

  // ---- Payment webhook: raw body (HMAC) so it MUST be mounted before express.json ----
  app.use('/api/v1/webhooks', webhookRouter);
  app.use(express.json({ limit: '200kb' }));

  // ---- Rate limiting: shared in Redis so limits hold across every replica and worker ----
  const useRedisStore = Boolean(redis && redis.status === 'ready');
  const store = (prefix: string): Partial<Options> =>
    useRedisStore && redis
      ? { store: new RedisStore({ sendCommand: ((...args: string[]) => redis.call(...(args as [string, ...string[]]))) as never, prefix }) }
      : {};

  const normalizeClientIp = (rawIp?: string) => {
    const ip = (rawIp || 'unknown').replace(/^::ffff:/, '');
    return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') + '::/64' : ip;
  };

  const common = { standardHeaders: true, legacyHeaders: false, passOnStoreError: true, validate: false } as const;

  // Per account+IP (stops guessing one account) ...
  const authPerAccount = rateLimit({
    ...common,
    windowMs: 15 * 60_000,
    limit: 30,
    keyGenerator: (req) => {
      const b = req.body as { phone?: string; username?: string; email?: string } | undefined;
      return `${normalizeClientIp(req.ip)}:${String(b?.phone || b?.username || b?.email || 'anon').trim().toLowerCase().slice(0, 64)}`;
    },
    message: { error: 'Too many attempts, please try again later', code: 'RATE_LIMITED' },
    ...store('rl:auth:'),
  });
  // ... and per IP overall (stops one IP spraying many accounts). A school NAT stays comfortably below this.
  const authPerIp = rateLimit({
    ...common,
    windowMs: 15 * 60_000,
    limit: 300,
    keyGenerator: (req) => normalizeClientIp(req.ip),
    message: { error: 'Too many attempts from this network, please try again later', code: 'RATE_LIMITED' },
    ...store('rl:authip:'),
  });
  const globalLimiter = rateLimit({
    ...common,
    windowMs: 60_000,
    limit: env.RATE_LIMIT_PER_MIN,
    keyGenerator: (req) => {
      const a = req.headers.authorization;
      return a?.startsWith('Bearer ') ? `tok:${crypto.createHash('sha1').update(a.slice(7)).digest('hex').slice(0, 16)}` : `ip:${normalizeClientIp(req.ip)}`;
    },
    message: { error: 'Too many requests, please slow down', code: 'RATE_LIMITED' },
    ...store('rl:global:'),
  });

  app.use(globalLimiter);
  app.use('/api/v1/public/auth', authPerIp, authPerAccount);
  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/super', superRouter);
  app.use('/api/v1/school', schoolRouter);
  app.use('/api/v1/teacher', teacherRouter);
  app.use('/api/v1/student', studentRouter);
  app.use('/api/v1/files', filesRouter);

  app.use((_req, res) => res.status(404).json({ error: 'Route not found', code: 'NOT_FOUND' }));
  app.use(errorHandler);
  return app;
}
