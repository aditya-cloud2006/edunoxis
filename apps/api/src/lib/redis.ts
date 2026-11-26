import IORedis from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

// ioredis exports the class as `.Redis` on the namespace object under ESM + NodeNext
const RedisClass = (IORedis as unknown as { Redis: typeof IORedis.Redis }).Redis ?? IORedis;

type RedisInstance = InstanceType<typeof IORedis.Redis>;

let _redis: RedisInstance | null = null;
let _warnedOnce = false;

/**
 * Lazy singleton Redis connection hardened against transient disconnects and boot races.
 */
export function getRedis(): RedisInstance | null {
  if (_redis) return _redis;
  if (!env.REDIS_URL) return null;

  _redis = new RedisClass(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    enableOfflineQueue: false,
    lazyConnect: true,
    retryStrategy(times: number) {
      return Math.min(times * 1000, 15_000);
    },
  });

  _redis.on('error', (err: Error) => {
    if (!_warnedOnce && env.NODE_ENV !== 'test') {
      _warnedOnce = true;
      logger.warn('redis_unavailable', { err: err.message || 'unavailable' });
    }
  });

  _redis.on('ready', () => {
    _warnedOnce = false;
    logger.info('redis_ready');
  });

  return _redis;
}

/**
 * Attempts a brief initial connection (default 600ms) so startup knows whether Redis is immediately reachable.
 */
export async function connectRedisQuick(timeoutMs = 600): Promise<boolean> {
  const client = getRedis();
  if (!client) return false;
  if (client.status === 'ready') return true;
  try {
    await Promise.race([
      client.connect().then(() => client.ping()),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Redis connect timeout')), timeoutMs)),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function disconnectRedis(): Promise<void> {
  if (_redis) {
    try {
      await _redis.quit();
    } catch {
      _redis.disconnect();
    }
    _redis = null;
  }
}

export function redisReady(): boolean {
  const r = getRedis();
  return Boolean(r && r.status === 'ready');
}

/** Security-critical state (OTP, lockouts, caps) must not silently disappear: in production a missing Redis is a 503, not a bypass. */
export function requireRedisForSecurity() {
  const r = getRedis();
  if (r && r.status === 'ready') return r;
  if (env.isProd) throw new Error('REDIS_UNAVAILABLE');
  return null;
}
