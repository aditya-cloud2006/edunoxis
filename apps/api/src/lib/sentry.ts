import crypto from 'node:crypto';
import { env } from '../config/env.js';

interface SentryParts {
  endpoint: string;
  key: string;
}

function parseDsn(dsn: string): SentryParts | null {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\/+/, '');
    if (!projectId || !u.username) return null;
    const origin = `${u.protocol}//${u.host}`;
    return {
      endpoint: `${origin}/api/${projectId}/envelope/`,
      key: u.username,
    };
  } catch {
    return null;
  }
}

/**
 * Optional zero-dependency Sentry error capture hook. Active only when SENTRY_DSN is configured.
 */
export function captureErrorToSentry(err: unknown, context?: Record<string, unknown>): void {
  if (!env.SENTRY_DSN) return;
  const parts = parseDsn(env.SENTRY_DSN);
  if (!parts) return;

  const errorObj = err instanceof Error ? err : new Error(String(err));
  const eventId = crypto.randomUUID().replace(/-/g, '');
  const now = new Date().toISOString();

  const header = JSON.stringify({ event_id: eventId, sent_at: now, dsn: env.SENTRY_DSN });
  const itemHeader = JSON.stringify({ type: 'event' });
  const payload = JSON.stringify({
    event_id: eventId,
    timestamp: now,
    level: 'error',
    platform: 'node',
    environment: env.NODE_ENV,
    exception: {
      values: [
        {
          type: errorObj.name,
          value: errorObj.message,
        },
      ],
    },
    extra: context ?? {},
  });

  const body = `${header}\n${itemHeader}\n${payload}\n`;
  void fetch(parts.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parts.key}, sentry_client=edunoxis-api/0.1`,
    },
    body,
  }).catch(() => undefined);
}
