# Edunoxis — Production Readiness Audit & Hardening (26 Nov 2026)

## Verdict
**Before:** NOT production-ready. **After this patch:** the *backend/API + infra* is production-grade and tested. The *frontends are still demo (mock/localStorage data)* and must be wired to the API — that is the one big remaining task.

## What was wrong (all reproduced live against a real Postgres)
| # | Problem | Fix |
|---|---|---|
| 1 | Student "pay" endpoint marked fee fully paid with no payment | Removed; Razorpay order -> verify (HMAC) -> webhook; payment ledger (`FeePayment`), row-locked, idempotent |
| 2 | Hardcoded default passwords (`admin@123`, `super@123`) for new schools / seed | Random one-time passwords, `mustChangePassword` gate, strong policy (10+ chars) |
| 3 | JWT never revocable; disabled/suspended users kept access | `tokenVersion` claim, logout-all, change-password revokes, school suspend invalidates cache |
| 4 | No lockout / weak OTP (`1234` allowed anywhere, non-atomic attempts) | Lockout, OTP cooldown + atomic attempts, demo OTP impossible in production, Redis required in prod |
| 5 | Migration drift (googleId/avatarUrl missing in migrations — fresh DB crashed) | New migrations; drift check = 0 on fresh DB |
| 6 | Racy counters (receipt/admission numbers), duplicate invoices, dates as free text | `Counter` table (atomic upsert), unique `(school,student,month)`, ISO dates |
| 7 | Unbounded lists, no RBAC matrix, deletes that orphan payments | Pagination everywhere, RBAC matrix, FK `Restrict` |
| 8 | No prod config validation, CORS errors = 500, wrong proxy trust | Fail-fast env validation, safe CORS, `TRUST_PROXY_HOPS`, request-id + JSON logs |
| 9 | Self-signup abuse, super admin open to internet | Per-IP daily cap, `SIGNUP_ENABLED`, `SUPER_ADMIN_IP_ALLOWLIST` |

Tenant isolation (`schoolId` on every query) was already sound and is covered by tests.

## Scale design: "only pay for infra, don't rewrite code"
Stateless API (JWT + Redis) -> add replicas / `CLUSTER_WORKERS`. Rate limits, OTP, caches, locks live in Redis (shared). Everything else is configuration:

| Load | What you change (no code) |
|---|---|
| Up to ~50k users | 1-2 API containers, 1 Postgres (4 vCPU), 1 Redis |
| 50k - 500k | More API replicas, **PgBouncer**, managed Postgres + 1-2 **read replicas**, bigger Redis |
| 500k+ | Bigger Postgres, more replicas, CDN in front, S3 for uploads |

Connection budget: `replicas x CLUSTER_WORKERS x DB_POOL_MAX` must stay below Postgres/PgBouncer limits.
**Honest note:** "zero code change forever" doesn't exist. At multi-million users expect *planned* work: partitioning `Attendance` by month, a job queue (SMS/push/report cards), read-replica routing for reports. The schema/indexes already make these additive, not rewrites.

## Verified
- `tsc` clean, `npm run build` OK; 6 unit + 31 integration tests pass (real Postgres + Redis): RBAC matrix, tenant isolation, payment/webhook flow, token revocation, lockout, sibling switch, pagination bounds, maintenance job, prod-config validator.
- All 4 migrations apply on an empty DB; schema-vs-DB drift = 0.

## Deploy
1. `cp .env.production.example .env.production` and fill every value (API refuses to boot with placeholders).
2. `docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate`
3. `docker compose -f docker-compose.prod.yml --env-file .env.production up -d`
4. Create owner account once: `SEED_SUPER_EMAIL=... SEED_SUPER_PASSWORD=... npm run seed -w @school/api`
5. TLS (Cloudflare / certbot) in front of nginx; set `TRUST_PROXY_HOPS` accordingly.

## Still TODO before real launch (not done in this patch)
1. **Wire frontends to the API** (4 web apps + Flutter): they use mock data/localStorage; remove bundled demo credentials & offline-fallback logins (e.g. `school-admin/App.jsx` falls back to local password match when API is down — a security hole in production). Use `@school/store` -> API client with pagination.
2. Flutter: disable cleartext traffic, set production `API_URL`, release signing.
3. File uploads -> S3 + signed URLs (not built). SMS/push provider + queue.
4. Backups (PITR), monitoring/alerts (logs are JSON, ready for Loki/Datadog), load test with k6 before go-live.
5. External penetration test + privacy review (student data / DPDP Act).
