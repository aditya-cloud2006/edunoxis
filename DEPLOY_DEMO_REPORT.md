# Edunoxis MVP Demo Deployment Report (Vercel + Render + Neon + Upstash)

## 1. Target Service URLs (Placeholders Until You Provision & Deploy)

| Service | Platform (Free Tier) | Workspace / Package | Placeholder URL |
| --- | --- | --- | --- |
| **API** | Render Web Service | `@school/api` | `https://edunoxis-demo-api.onrender.com` |
| **Marketing** | Vercel Project #1 | `@school/marketing` | `https://edunoxis-marketing.vercel.app` |
| **Super Admin** | Vercel Project #2 | `@school/super-admin` | `https://edunoxis-super-admin.vercel.app` |
| **School Admin** | Vercel Project #3 | `@school/school-admin` | `https://edunoxis-school-admin.vercel.app` |
| **Teacher Portal** | Vercel Project #4 | `@school/teacher` | `https://edunoxis-teacher.vercel.app` |
| **Student & Parent** | Vercel Project #5 | `@school/student` | `https://edunoxis-student.vercel.app` |
| *(Optional) Mobile Web* | Vercel Project #6 | `@school/web` | `https://edunoxis-mobile-web.vercel.app` |

*(Managed Data Stores: PostgreSQL on Neon Free Tier; Redis on Upstash Free Tier via `rediss://` TLS.)*

---

## 2. Files Changed & Added

| File | Why |
| --- | --- |
| [env.ts](apps/api/src/config/env.ts) | Added `ENABLE_SMS_QUEUE` boolean env flag (default `'false'`), exported as `env.smsQueueEnabled`; production fail-fast checks left completely intact. |
| [server.ts](apps/api/src/server.ts) | Starts BullMQ SMS queue only when `redisOk && env.smsQueueEnabled` so Upstash free-tier quota is not burned by idle worker polling. |
| [smsQueue.ts](apps/api/src/lib/smsQueue.ts) | Guarded queue startup behind `env.smsQueueEnabled` and added TLS support (`tls: {}`) in `bullConnection()` for `rediss://` URLs. |
| [seed-demo.ts](apps/api/prisma/seed-demo.ts) | Created dedicated idempotent demo seed (`SVM-01` school, 4 classes, 5 teachers, 30 fake students, attendance, fee invoices/receipts, exam results/marks, homework, notices, events, transport, library) requiring `SEED_SUPER_PASSWORD` & `SEED_DEMO_PASSWORD` via env (zero hard-coded passwords). |
| [apps/api/package.json](apps/api/package.json) | Added `"seed:demo": "tsx prisma/seed-demo.ts"` script. |
| [apps/api/.env.example](apps/api/.env.example) | Documented `ENABLE_SMS_QUEUE`, `CLUSTER_WORKERS`, `DB_POOL_MAX`, and `TRUST_PROXY_HOPS`. |
| [render.yaml](render.yaml) | Added Render Free Blueprint (`buildCommand`, `startCommand`, `/health`, safe concurrency/pool settings, secret placeholders). |
| [ui.jsx](packages/ui/src/ui.jsx) & [styles.css](packages/ui/src/styles.css) | Exported `<DemoBanner />` component rendered whenever `VITE_DEMO === 'true'`. |
| [config.js](apps/marketing/src/config.js) | Added `VITE_SUPER_ADMIN_URL` + `VITE_STUDENT_URL` / `VITE_STUDENT_APP_URL` support and gated `localhost` defaults behind `import.meta.env.DEV`. |
| [apps/marketing/src/App.jsx](apps/marketing/src/App.jsx) | Added `<DemoBanner />` inside `.mkt-nav-wrap` and conditional Super Admin portal link in footer. |
| [apps/super-admin/src/App.jsx](apps/super-admin/src/App.jsx), [apps/school-admin/src/App.jsx](apps/school-admin/src/App.jsx), [apps/teacher/src/App.jsx](apps/teacher/src/App.jsx), [apps/student/src/App.jsx](apps/student/src/App.jsx) | Mounted `<DemoBanner />` at root of every web app. |
| [StudentPortal.jsx](apps/student/src/StudentPortal.jsx) | Shows explicit `"Online payments are disabled in this demo..."` banner and `"Disabled in demo"` label when `VITE_DEMO=true` and Razorpay keys are absent. |
| `apps/*/index.html` (all 5 web apps) | Added `<meta name="referrer" content="strict-origin-when-cross-origin" />`. |
| [smoke-demo.mjs](scripts/smoke-demo.mjs) | Created zero-dependency Node E2E smoke test script covering health, readiness, CORS, Super Admin, School creation, Teacher temp-password flow, Attendance marking, and Parent demo OTP `1234`. |
| [DEPLOY_DEMO_NOTES.md](docs/DEPLOY_DEMO_NOTES.md) & [DEPLOY_DEMO.md](docs/DEPLOY_DEMO.md) | Recorded codebase audit findings and complete step-by-step free-tier deployment checklist. |

> **Why no per-app `vercel.json` files were added:** All 5 React apps use `HashRouter` (`react-router-dom`), so deep links route through `#/...` on `/index.html` without requiring Vercel SPA fallback rewrites.

---

## 3. Exact Environment Variable Names per Service

### A. Render API (`edunoxis-demo-api`)
- **Non-secret config (already prefilled in `render.yaml`)**: `NODE_ENV`, `ALLOW_DEMO_OTP`, `ENABLE_SMS_QUEUE`, `SIGNUP_ENABLED`, `CLUSTER_WORKERS`, `DB_POOL_MAX`, `TRUST_PROXY_HOPS`, `RATE_LIMIT_PER_MIN`, `LOG_LEVEL`, `JWT_SECRET` (`generateValue: true`)
- **Set manually in Render Dashboard**: `DATABASE_URL` (Neon **pooled**), `DIRECT_URL` (Neon **direct**), `REDIS_URL` (Upstash `rediss://`), `CORS_ORIGINS` (exact 5 `https://*.vercel.app` origins), optional `GOOGLE_CLIENT_ID`, optional `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` (test keys only)

### B. Vercel Web Apps (all 5 projects)
- Common vars: `VITE_API_URL` (`https://<render-api>.onrender.com`, no trailing slash or `/api/v1`), `VITE_DEMO` (`true`), optional `VITE_GOOGLE_CLIENT_ID`
- Additional vars on **Marketing (`edunoxis-marketing`) only**: `VITE_SCHOOL_ADMIN_URL`, `VITE_TEACHER_URL`, `VITE_STUDENT_URL`, `VITE_SUPER_ADMIN_URL`

### C. Laptop One-Time Migration & Seed
- `DATABASE_URL`, `DIRECT_URL`, `SEED_SUPER_EMAIL`, `SEED_SUPER_PASSWORD`, `SEED_DEMO_PASSWORD`

---

## 4. Manual Steps Required from You (In Exact Order)
See [docs/DEPLOY_DEMO.md](docs/DEPLOY_DEMO.md) for click-by-click commands and settings:
1. Create a **Neon** project and copy pooled (`DATABASE_URL`) + direct (`DIRECT_URL`) SSL strings.
2. Create an **Upstash Redis** database and copy the `rediss://` URL (`REDIS_URL`).
3. Run `npx prisma migrate deploy` and `npm run seed:demo` from `apps/api` on your laptop using `DIRECT_URL`, `SEED_SUPER_EMAIL`, `SEED_SUPER_PASSWORD`, and `SEED_DEMO_PASSWORD`.
4. Push this repo to GitHub and deploy **Render** Blueprint (`render.yaml`) with Neon + Upstash secrets and a temporary `CORS_ORIGINS`.
5. Create **5 Vercel projects** (Root Directory `.`, Install Command `npm ci`, workspace build commands `npm run build -w @school/...`, Output Directory `apps/<name>/dist`) and copy their 5 live `*.vercel.app` URLs.
6. Update `CORS_ORIGINS` on Render to the exact 5 Vercel URLs and redeploy the API.
7. Add `VITE_SCHOOL_ADMIN_URL`, `VITE_TEACHER_URL`, `VITE_STUDENT_URL`, `VITE_SUPER_ADMIN_URL` to the Marketing project on Vercel and redeploy Marketing.
8. Run `scripts/smoke-demo.mjs` and test signup, teacher temp password, and OTP `1234` in the browser.

---

## 5. Verification Results (Honest Status)

| Check | Status | Details & Evidence |
| --- | --- | --- |
| **API Typecheck & Build** | **Passed** | `npm run typecheck -w @school/api` & `npm run build -w @school/api` exited 0. |
| **API Security Unit Tests** | **Passed (6/6)** | `npm run test -w @school/api` (`security.test.ts`): 6 passed, 0 failed, 0 skipped. |
| **API Integration Tests (Postgres + Redis)** | **Passed (34/34)** | Ran `prisma migrate deploy` + `npm run test:integration -w @school/api` against isolated local `school_erp_test` DB & Redis DB 15 (`TEST_DATABASE_URL` / `TEST_REDIS_URL`): 34 passed, 0 failed, 0 skipped (`5527.99ms`). |
| **Demo Seed Execution** | **Passed** | Ran `npm run seed:demo -w @school/api` against `school_erp_test`: verified empty-password guard works and seeded 1 Super Admin + `SVM-01` (4 classes, 5 teachers, 30 students). |
| **All Web Builds (`VITE_DEMO=true`)** | **Passed (6/6)** | Built `@school/marketing`, `@school/student`, `@school/school-admin`, `@school/teacher`, `@school/super-admin`, and `@school/web` via Vite with `VITE_DEMO=true`. |
| **Secret Scan** | **Passed** | `git grep -nI "rediss://\|postgres://\|JWT_SECRET=" -- ':!*.example'` returned 0 matches. |
| **End-to-End Flow (`smoke-demo.mjs`)** | **Passed Locally (9/9)** | Ran against running local API (`http://localhost:4000`) with `DEMO_ORIGIN=http://localhost:5177`: verified `/health`, `/ready`, CORS header, Super Admin login, school creation, principal login, teacher creation + temp-password forced change, class attendance mark, and Parent OTP `1234` login + fees state. |
| **Live Cloud URLs (Render / Vercel / Neon / Upstash)** | **Not Run Yet** | Not verified against live `*.onrender.com` / `*.vercel.app` URLs because cloud account creation, secrets, and deployments must be executed by you first (Steps 1–8 in `docs/DEPLOY_DEMO.md`). |
| **Browser Deep-Link Refresh & Console Check on Deployed Vercel** | **Not Run Yet** | Pending Vercel deployment URLs (note all apps use `HashRouter`, confirmed in source inspection). |

---

## 6. Free-Tier Limits & What Breaks First Under Load
- **Render Free Web Service**: Spins down after ~15 minutes of inactivity (30–50s cold-start delay on first request), capped at 512 MB RAM and 0.1 CPU (`CLUSTER_WORKERS=1`). Heavy bcrypt logins (`BCRYPT_ROUNDS=12`) or concurrent PDF/CSV exports will be the first CPU bottleneck under simultaneous logins. *(Use a free 14-min HTTP ping to `/health` before client demos.)*
- **Upstash Redis Free**: Capped at 500,000 commands/month (~16k/day) and 256 MB storage. With `ENABLE_SMS_QUEUE=false`, idle usage is near zero; high request volume triggers per-request rate-limit (`rate-limit-redis`) + cache lookups (~2–4 commands/request), which will hit the monthly command cap if abused or load-tested continuously.
- **Neon Free PostgreSQL**: Limited monthly active compute hours and auto-suspend after 5 minutes of inactivity (adds ~1–2s cold wake on the first SQL query after idle). Pooled connections (`DATABASE_URL`, `DB_POOL_MAX=5`) prevent connection exhaustion during short bursts.
- **Vercel Hobby**: 100 GB/month bandwidth and 100 deployments/day across static Vite SPAs (very generous for demos; static assets rarely hit limits first).

---

## 7. Required Changes Before Real Production Launch
1. Switch API to **`NODE_ENV=production`** (enforces `assertProductionConfig` fail-fast validation and disables Demo OTP `1234` permanently).
2. Configure a real SMS gateway (`SMS_WEBHOOK_URL`) and enable BullMQ delivery (`ENABLE_SMS_QUEUE=true` with paid Upstash/managed Redis for worker polling).
3. Replace free-tier URLs with **custom HTTPS domains** in `CORS_ORIGINS` and Vercel `VITE_*` portal env vars.
4. Set **`SUPER_ADMIN_IP_ALLOWLIST`** to office/VPN IPs, enforce strong rotating `JWT_SECRET` + `OTP_SECRET`, and configure automated PostgreSQL backups (`scripts/backup-postgres.sh` or Neon point-in-time recovery on a paid plan).
5. Provision live **Razorpay** keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) + **S3/R2 bucket** credentials for file uploads, and upgrade Render/Neon/Redis off sleep-prone free tiers.
