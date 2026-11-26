import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaRead?: PrismaClient;
};

function makeClient(connectionString: string) {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: env.DB_POOL_MAX,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    }),
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

/**
 * Primary Prisma singleton using the Rust-free query compiler (engineType = "client") with node-postgres.
 *
 * Connection budget (IMPORTANT for scaling without code changes):
 *   total DB connections = API replicas x CLUSTER_WORKERS x DB_POOL_MAX
 * Keep that below Postgres max_connections, or put PgBouncer (transaction mode) in front and point DATABASE_URL at it.
 * Migrations must use DIRECT_URL (a direct Postgres connection), never the pooler.
 */
export const prisma = globalForPrisma.prisma ?? makeClient(env.DATABASE_URL);

/**
 * Read-replica Prisma client for heavy read-only reports.
 * Falls back cleanly to primary when DATABASE_REPLICA_URL is unset.
 */
export const prismaRead =
  globalForPrisma.prismaRead ??
  (env.DATABASE_REPLICA_URL ? makeClient(env.DATABASE_REPLICA_URL) : prisma);

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaRead = prismaRead;
}

export function getDbPoolConfig() {
  return {
    poolMax: env.DB_POOL_MAX,
    replicaConfigured: Boolean(env.DATABASE_REPLICA_URL),
  };
}
