import type { Prisma, PrismaClient } from '@prisma/client';

type Db = Prisma.TransactionClient | PrismaClient;

/**
 * Atomic, gap-tolerant sequence per (scope, key). Safe under any concurrency and across any number of API replicas
 * (single INSERT .. ON CONFLICT .. RETURNING statement, no read-modify-write in application code).
 */
export async function nextSeq(db: Db, scope: string, key: string): Promise<number> {
  const rows = await db.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("scope", "key", "value") VALUES (${scope}, ${key}, 1)
    ON CONFLICT ("scope", "key") DO UPDATE SET "value" = "Counter"."value" + 1
    RETURNING "value"`;
  return Number(rows[0].value);
}

/** Make sure a counter is at least `min` (used when onboarding schools with pre-existing admission numbers). */
export async function ensureSeqAtLeast(db: Db, scope: string, key: string, min: number): Promise<void> {
  await db.$executeRaw`
    INSERT INTO "Counter" ("scope", "key", "value") VALUES (${scope}, ${key}, ${min})
    ON CONFLICT ("scope", "key") DO UPDATE SET "value" = GREATEST("Counter"."value", ${min})`;
}
