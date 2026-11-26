import { getRedis } from './redis.js';

/**
 * Distributed Redis JSON cache helpers with graceful no-op fallback if Redis is disabled.
 * Keeps hot read endpoints & auth verification off PostgreSQL at 100K-10M scale.
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (!redis || redis.status !== 'ready') return null;
  try {
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const redis = getRedis();
  if (!redis || redis.status !== 'ready') return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Non-fatal cache write failure
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  const redis = getRedis();
  if (!redis || redis.status !== 'ready' || !keys.length) return;
  try {
    await redis.del(...keys);
  } catch {
    // Non-fatal cache invalidation failure
  }
}

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

/**
 * Bounded pagination parser preventing unbounded memory spikes on multi-million-row tables.
 */
export function parsePagination(query: Record<string, unknown>, defaultLimit = 50, maxLimit = 200): PaginationParams {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), maxLimit) : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

export function buildPageMeta(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
