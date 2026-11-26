import crypto from 'node:crypto';
import { prisma } from './prisma.js';
import { getRedis } from './redis.js';
import { logger } from './logger.js';
import { todayIST } from './dates.js';

/** Idempotent housekeeping. Safe to run from every replica: a Redis lock makes only one of them do the work per interval. */
export async function runMaintenance(): Promise<{ overdueInvoices: number; overdueBooks: number; expiredSchools: number }> {
  const today = todayIST();
  const isoOnly = '^\\d{4}-\\d{2}-\\d{2}$';
  const overdueInvoices = await prisma.$executeRaw`
    UPDATE "FeeInvoice" SET "status" = 'OVERDUE'
    WHERE "status" IN ('DUE','PARTIAL') AND "dueDate" ~ ${isoOnly} AND "dueDate" < ${today}`;
  const overdueBooks = await prisma.$executeRaw`
    UPDATE "LibraryIssue" SET "status" = 'OVERDUE'
    WHERE "status" = 'ISSUED' AND "dueDate" ~ ${isoOnly} AND "dueDate" < ${today}`;
  const expired = await prisma.school.updateMany({ where: { status: { in: ['TRIAL', 'ACTIVE'] }, expiryDate: { lt: new Date() } }, data: { status: 'EXPIRED' } });
  return { overdueInvoices, overdueBooks, expiredSchools: expired.count };
}

export function startMaintenanceLoop(intervalMs = 10 * 60_000): () => void {
  const token = crypto.randomUUID();
  const tick = async () => {
    try {
      const redis = getRedis();
      if (redis && redis.status === 'ready') {
        const got = await redis.set('lock:maintenance', token, 'PX', Math.floor(intervalMs * 0.9), 'NX');
        if (got !== 'OK') return;
      }
      const r = await runMaintenance();
      logger.info('maintenance_done', r);
    } catch (e) {
      logger.error('maintenance_failed', { err: String(e) });
    }
  };
  const first = setTimeout(tick, 15_000);
  const timer = setInterval(tick, intervalMs);
  first.unref();
  timer.unref();
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
