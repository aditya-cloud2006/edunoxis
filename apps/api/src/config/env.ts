import 'dotenv/config';
import { z } from 'zod';

const bool = z.enum(['true', 'false']);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().optional(),
  DATABASE_REPLICA_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  /** Max connections held by ONE api process. Total = replicas x workers x DB_POOL_MAX (keep below Postgres/PgBouncer limits). */
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  JWT_SECRET: z.string().optional(),
  /** Separate key for OTP hashing so a JWT-secret rotation does not invalidate OTP logic (falls back to a JWT_SECRET-derived key). */
  OTP_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(15).default(12),
  CORS_ORIGINS: z.string().optional(),
  REDIS_URL: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().default(''),
  ALLOW_DEMO_OTP: bool.default('true'),
  ENABLE_SMS_QUEUE: bool.default('false'),
  SMS_WEBHOOK_URL: z.string().default(''),
  S3_ENDPOINT: z.string().default(''),
  S3_REGION: z.string().default('ap-south-1'),
  S3_BUCKET: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  S3_FORCE_PATH_STYLE: bool.default('false'),
  METRICS_TOKEN: z.string().default(''),
  SENTRY_DSN: z.string().default(''),
  CLUSTER_WORKERS: z.coerce.number().int().min(0).default(0),
  /** Number of reverse proxies in front of the API (nginx = 1, Cloudflare + nginx = 2). Controls req.ip. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  /** Comma separated IPs allowed to reach /api/v1/super and super-admin login. Empty = no restriction. */
  SUPER_ADMIN_IP_ALLOWLIST: z.string().default(''),
  /** Public institution self-signup (trial). Disable to onboard schools only from the Super Admin console. */
  SIGNUP_ENABLED: bool.default('true'),
  SIGNUP_DAILY_LIMIT_PER_IP: z.coerce.number().int().min(1).default(5),
  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
  /** Per-token (or per-IP when anonymous) request budget per minute across all replicas. */
  RATE_LIMIT_PER_MIN: z.coerce.number().int().min(10).default(600),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const d = parsed.data;
const isProd = d.NODE_ENV === 'production';

const DEV_DATABASE_URL = 'postgresql://schoolerp:schoolerp_dev_pass@localhost:5435/school_erp?schema=public';
const DEV_JWT_SECRET = 'dev-only-insecure-jwt-secret-do-not-use-in-production';
const DEV_ORIGINS =
  'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://localhost:5177,http://localhost:5178';

const PLACEHOLDER = /(replace|change[-_ ]?me|changeme|example|your[-_ ]|dev[-_]|secret[-_]?key|password|default|insecure)/i;

/** Fail fast on anything that would make a production deployment unsafe. */
export function assertProductionConfig(cfg: {
  JWT_SECRET?: string;
  DATABASE_URL?: string;
  REDIS_URL?: string;
  CORS_ORIGINS?: string;
  OTP_SECRET?: string;
}): string[] {
  const problems: string[] = [];
  if (!cfg.JWT_SECRET || cfg.JWT_SECRET.length < 32 || PLACEHOLDER.test(cfg.JWT_SECRET)) {
    problems.push('JWT_SECRET must be set to a random value of at least 32 characters (not a placeholder). Generate one with: openssl rand -base64 48');
  }
  if (cfg.OTP_SECRET && (cfg.OTP_SECRET.length < 32 || PLACEHOLDER.test(cfg.OTP_SECRET))) {
    problems.push('OTP_SECRET, when set, must be a random value of at least 32 characters.');
  }
  if (!cfg.DATABASE_URL) problems.push('DATABASE_URL is required in production.');
  else if (/schoolerp_dev_pass|:postgres@|:password@/i.test(cfg.DATABASE_URL)) {
    problems.push('DATABASE_URL still contains a development/default password.');
  }
  if (!cfg.REDIS_URL) problems.push('REDIS_URL is required in production (rate limiting, OTP and auth cache depend on it).');
  if (!cfg.CORS_ORIGINS || /localhost|127\.0\.0\.1/.test(cfg.CORS_ORIGINS)) {
    problems.push('CORS_ORIGINS must list your real https origins (no localhost) in production.');
  }
  return problems;
}

if (isProd) {
  const problems = assertProductionConfig(d);
  if (problems.length) {
    console.error('Refusing to start in production with unsafe configuration:\n - ' + problems.join('\n - '));
    process.exit(1);
  }
}

export const env = {
  ...d,
  isProd,
  DATABASE_URL: d.DATABASE_URL ?? DEV_DATABASE_URL,
  JWT_SECRET: d.JWT_SECRET ?? DEV_JWT_SECRET,
  OTP_SECRET: d.OTP_SECRET ?? '',
  REDIS_URL: d.REDIS_URL ?? (isProd ? '' : 'redis://localhost:6380'),
  /** Demo OTP (1234) can never be enabled in production. */
  allowDemoOtp: d.ALLOW_DEMO_OTP === 'true' && !isProd,
  smsQueueEnabled: d.ENABLE_SMS_QUEUE === 'true',
  signupEnabled: d.SIGNUP_ENABLED === 'true',
  corsOriginList: (d.CORS_ORIGINS ?? DEV_ORIGINS).split(',').map((o) => o.trim()).filter(Boolean),
  superAdminIps: d.SUPER_ADMIN_IP_ALLOWLIST.split(',').map((o) => o.trim()).filter(Boolean),
  razorpayEnabled: Boolean(d.RAZORPAY_KEY_ID && d.RAZORPAY_KEY_SECRET),
  s3Enabled: Boolean(d.S3_BUCKET && d.S3_ACCESS_KEY_ID && d.S3_SECRET_ACCESS_KEY),
  s3ForcePathStyle: d.S3_FORCE_PATH_STYLE === 'true',
};
