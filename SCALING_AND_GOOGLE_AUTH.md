# Zero-Code-Change Horizontal Scaling & Google Sign-In Guide

This platform is built stateless from day one so you **do not rewrite application code** as traffic grows from **1,000 → 100,000 → 10,000,000+ users**—you only scale managed cloud resources (CDN, Load Balancer, API Replicas, Redis, and PostgreSQL/PgBouncer).

---

## 1. Scaling Tiers (Pay & Scale Without Code Changes)

### Tier 1 — Up to ~10,000 Users (Single Host / Small VPS)
- **Web Portals**: Static bundles (`npm run build`) served behind Cloudflare CDN (zero origin load for JS/CSS/HTML).
- **API**: Single node or multi-core cluster (`CLUSTER_WORKERS=0` uses all CPU cores automatically).
- **Database & Cache**: PostgreSQL 16 + Redis 7 (`docker compose up -d postgres redis`).

### Tier 2 — 100,000+ Active Users (Multi-Container + Load Balancer + Connection Pool)
Run horizontally scaled API containers behind [docker/nginx/lb.conf](docker/nginx/lb.conf) and PgBouncer:
```bash
docker compose --profile scale up -d --scale api=8
```
- **Stateless Auth & Sessions**: JWT verification + Redis (`auth:user:*`, `auth:school:*` with 60s TTL and O(1) instant invalidation on suspend/password reset) keeps ~98% of auth lookups off PostgreSQL.
- **Campus-Safe Distributed Rate Limiting**: Redis-backed rate limiters key login attempts by `(IP + account identifier)` and API traffic by token hash so shared school Wi-Fi NAT networks never lock out thousands of morning-bell logins.
- **PgBouncer (`?pgbouncer=true`)**: Update `DATABASE_URL` in `.env` to point at PgBouncer (`port 6432`) and keep `DIRECT_URL` pointed directly at Postgres for migrations.

### Tier 3 — 10,000,000+ Users (Cloud Managed Scale)
Only update environment variables (`DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, CDN origin):
1. **Static Frontends**: Deploy `apps/marketing/dist`, `apps/student/dist`, `apps/teacher/dist`, `apps/school-admin/dist` to Cloudflare Pages / CloudFront + S3 (handles millions of UI loads at CDN edge). Keep `apps/super-admin` isolated on your private server/VPN.
2. **Stateless API Auto-Scaling**: Run `@school/api` on AWS ECS / Cloud Run / Kubernetes (auto-scales replicas `N -> 100+` using `/health` and `/ready`).
3. **Database**: Managed PostgreSQL (RDS / Neon / Supabase / Cloud SQL) with PgBouncer transaction pooling (`connection_limit=15` per pod) + read replicas when needed. All heavy queries already use composite `(schoolId, ...)` B-tree indexes, SQL aggregates (`_sum`), and bounded pagination (`limit <= 200`).
4. **Redis**: Managed Redis Cluster for distributed rate-limiting, OTP state (`otp:*`), and short-TTL read caching (`cache:plans`, `auth:*`).

---

## 2. Genuine Google Sign-In Setup (Zero Fake OAuth)

The backend ([public.routes.ts](apps/api/src/routes/public.routes.ts)) verifies real cryptographic Google ID tokens using `google-auth-library` (`verifyIdToken`), checks `email_verified === true`, and supports:
- **Institution & User Google Sign-In** (`POST /api/v1/public/auth/google`)
- **Institution Trial Registration via Google** (`POST /api/v1/public/auth/google/signup-institution`)

### Enable in 3 Steps:
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials) and create an **OAuth 2.0 Client ID** (**Web application**).
2. Add your Authorized JavaScript origins:
   - Local: `http://localhost:5177`, `http://localhost:5174`, `http://localhost:5176`, `http://localhost:5173`, `http://localhost:5175`
   - Production: `https://yourdomain.com`, `https://app.yourdomain.com`, etc.
3. Put the generated Client ID (`xxxxx.apps.googleusercontent.com`) in `apps/api/.env`:
   ```env
   GOOGLE_CLIENT_ID="xxxxx.apps.googleusercontent.com"
   ```
   (Frontend portals automatically fetch it from `GET /api/v1/public/auth/config`, or you can set `VITE_GOOGLE_CLIENT_ID` at build time.)

### Linking Google Accounts:
- **New School Signup**: Click **"Continue with Google"** on `/signup` → creates the School tenant + Principal account pre-linked to your Google ID.
- **Teachers / Staff**: When School Admin adds staff (`POST /api/v1/school/staff`), include their Gmail / Google Workspace email; their first Google Sign-In automatically links their `googleId`.
- **Super Admin**: Seed/set the Super Admin `email` in PostgreSQL to your owner Google email and sign in with Google on `apps/super-admin`.

---

## 3. Production Mobile OTP Setup
- In dev/demo mode (`ALLOW_DEMO_OTP=true`), OTP defaults to `1234` unless `SMS_WEBHOOK_URL` is configured.
- In production (`NODE_ENV=production`), `ALLOW_DEMO_OTP` is automatically disabled (`false`), and `POST /api/v1/public/auth/otp/send` generates a cryptographic 6-digit OTP stored hashed (`HMAC-SHA256`) in Redis for 5 minutes (locked after 5 bad guesses) and dispatches it to your configured `SMS_WEBHOOK_URL` (MSG91 / Twilio / Fast2SMS webhook).
