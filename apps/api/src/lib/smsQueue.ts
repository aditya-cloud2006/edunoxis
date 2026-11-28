import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import { env } from '../config/env.js';
import { logger } from './logger.js';
import { getRedis } from './redis.js';

export interface SmsJobPayload {
  phone: string;
  message?: string;
  otp?: string;
  schoolCode?: string;
  studentName?: string;
  kind: 'OTP' | 'FEE_REMINDER';
}

const QUEUE_NAME = 'sms-notifications';

let _queue: Queue<SmsJobPayload> | null = null;
let _worker: Worker<SmsJobPayload> | null = null;

function bullConnection(): ConnectionOptions | null {
  if (!env.REDIS_URL) return null;
  const u = new URL(env.REDIS_URL);
  return {
    host: u.hostname,
    port: Number(u.port) || 6379,
    password: u.password || undefined,
    username: u.username || undefined,
    ...(u.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

async function dispatchSmsWebhook(payload: SmsJobPayload): Promise<void> {
  if (!env.SMS_WEBHOOK_URL) {
    logger.debug('sms_skipped_no_webhook', { kind: payload.kind, phoneSuffix: payload.phone.slice(-4) });
    return;
  }
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 5000);
  try {
    const res = await fetch(env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ac.signal,
    });
    if (!res.ok) {
      throw new Error(`SMS webhook responded with ${res.status}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

export function startSmsQueue(): void {
  if (!env.smsQueueEnabled || _queue) return;
  const redis = getRedis();
  const conn = bullConnection();
  if (!conn || !redis || redis.status !== 'ready') return;

  _queue = new Queue<SmsJobPayload>(QUEUE_NAME, {
    connection: conn,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  _worker = new Worker<SmsJobPayload>(
    QUEUE_NAME,
    async (job) => {
      await dispatchSmsWebhook(job.data);
    },
    { connection: conn, concurrency: 10 }
  );

  _worker.on('failed', (job, err) => {
    logger.warn('sms_job_failed', { jobId: job?.id, attempt: job?.attemptsMade, err: err.message });
  });
}

/**
 * Enqueues an SMS dispatch onto BullMQ (never blocks the HTTP handler on SMS provider latency).
 * Falls back to fire-and-forget direct dispatch only in dev/test when Redis queue is uninitialized.
 */
export async function enqueueSms(payload: SmsJobPayload): Promise<{ queued: boolean }> {
  if (!_queue && env.smsQueueEnabled) startSmsQueue();
  if (_queue) {
    await _queue.add(payload.kind, payload);
    return { queued: true };
  }
  if (env.SMS_WEBHOOK_URL) {
    void dispatchSmsWebhook(payload).catch((e) => logger.warn('sms_fallback_failed', { err: String(e) }));
  }
  return { queued: false };
}

export async function getSmsQueueDepth(): Promise<{ waiting: number; active: number; delayed: number; failed: number }> {
  if (!_queue) return { waiting: 0, active: 0, delayed: 0, failed: 0 };
  try {
    const c = await _queue.getJobCounts('waiting', 'active', 'delayed', 'failed');
    return {
      waiting: c.waiting ?? 0,
      active: c.active ?? 0,
      delayed: c.delayed ?? 0,
      failed: c.failed ?? 0,
    };
  } catch {
    return { waiting: 0, active: 0, delayed: 0, failed: 0 };
  }
}

export async function closeSmsQueue(): Promise<void> {
  await _worker?.close().catch(() => undefined);
  await _queue?.close().catch(() => undefined);
  _worker = null;
  _queue = null;
}
