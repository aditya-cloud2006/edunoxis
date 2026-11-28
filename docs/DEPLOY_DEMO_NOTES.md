# Edunoxis Free-Tier Demo Deployment — Codebase Audit Notes

Generated from direct codebase inspection prior to applying demo-deployment changes.

---

## 1. Backend API (`apps/api`)
- **Env Validation (`apps/api/src/config/env.ts`)**:
  - Uses Zod (`envSchema`) and fails fast on startup (`process.exit(1)`) when `NODE_ENV=production` fails `assertProductionConfig` (`JWT_SECRET >= 32 chars` without placeholder words, `DATABASE_URL` non-dev, `REDIS_URL` present, `CORS_ORIGINS` non-empty and free of `localhost`/`127.0.0.1`).
  - `allowDemoOtp` is strictly gated: `d.ALLOW_DEMO_OTP === 'true' && !isProd`. Therefore, **`NODE_ENV=development` is required in demo mode** if demo OTP (`1234`) is used without a paid SMS gateway. Even with `NODE_ENV=development`, strong `JWT_SECRET`, explicit `CORS_ORIGINS`, `DATABASE_URL`, `DIRECT_URL`, and `REDIS_URL` should be set via Render environment variables.
  - `DB_POOL_MAX` defaults to `10`; `CLUSTER_WORKERS` defaults to `0` (meaning `os.cpus().length` in `server.ts`); `TRUST_PROXY_HOPS` defaults to `1`.
- **Express App & Middleware (`apps/api/src/app.ts`)**:
  - `app.set('trust proxy', env.TRUST_PROXY_HOPS)`. Behind Render's single reverse proxy layer, `TRUST_PROXY_HOPS=1` ensures `req.ip` resolves cleanly for rate limiting and signup caps.
  - `cors` checks exact string equality against `env.corsOriginList` (comma-separated `CORS_ORIGINS`); `credentials: false` (auth uses `Authorization: Bearer <jwt>` headers, not cookies).
  - `/health` returns `200 { status: 'ok' }` unthrottled without touching DB or Redis (safe and zero-quota for Render health checks / keep-warm pings).
  - `/ready` checks `SELECT 1` on PostgreSQL and `redis.ping()`.
  - Rate limiters (`globalLimiter`, `authPerIp`, `authPerAccount`) use `rate-limit-redis` when Redis is `ready`, otherwise fall back cleanly to in-memory store (`passOnStoreError: true`).
- **Process Bootstrap & Cluster (`apps/api/src/server.ts`)**:
  - Compiled entrypoint: `apps/api/dist/server.js` (per `tsconfig.json` `rootDir: "src"`, `outDir: "dist"`).
  - `CLUSTER_WORKERS=1` skips Node clustering and runs a single worker directly (ideal for Render free tier 0.1 CPU / 512 MB RAM).
  - Currently line 44 unconditionally calls `if (redisOk) startSmsQueue();` regardless of `SMS_WEBHOOK_URL`.
- **Build & Dockerfile (`apps/api/Dockerfile`, `apps/api/package.json`)**:
  - Build command from repo root: `npm ci --workspace=@school/api --include-workspace-root && npm run prisma:generate -w @school/api && npm run build -w @school/api` (or `npm ci && npm run prisma:generate -w @school/api && npm run build -w @school/api`).
  - Start command from repo root: `node apps/api/dist/server.js` (or `npm run start -w @school/api`).
- **Prisma & PostgreSQL (`apps/api/prisma/schema.prisma`, `apps/api/src/lib/prisma.ts`)**:
  - Uses Rust-free client (`engineType = "client"`) + `@prisma/adapter-pg` (`node-postgres` pool capped by `DB_POOL_MAX`). Supports Neon's `sslmode=require` pooled connection string.
  - `schema.prisma` already configures both `url = env("DATABASE_URL")` and `directUrl = env("DIRECT_URL")`, so `npx prisma migrate deploy` uses `DIRECT_URL` while runtime queries use `DATABASE_URL`.
- **Seed (`apps/api/prisma/seed.ts`)**:
  - Uses `@prisma/adapter-pg` with `DATABASE_URL` (falls back to default dev passwords in non-prod and seeds only 3 students + 12 teachers in `SVM-01` + `LFS-02`). A dedicated demo seed script (`seed-demo.ts`) requiring env-provided `SEED_SUPER_PASSWORD` and `SEED_DEMO_PASSWORD` and populating ~30 students, 5 teachers, classes, fees, attendance, and exam results is needed.

---

## 2. Web Apps (`apps/marketing`, `apps/super-admin`, `apps/school-admin`, `apps/teacher`, `apps/student`, `apps/web`)
- **Workspaces & Scripts**:
  - `@school/marketing` -> `npm run build -w @school/marketing` -> `dist`
  - `@school/super-admin` -> `npm run build -w @school/super-admin` -> `dist`
  - `@school/school-admin` -> `npm run build -w @school/school-admin` -> `dist`
  - `@school/teacher` -> `npm run build -w @school/teacher` -> `dist`
  - `@school/student` -> `npm run build -w @school/student` -> `dist`
  - `@school/web` -> `npm run build -w @school/web` -> `dist`
  - Notice `apps/marketing` depends only on `@school/ui`; portal apps depend on `@school/store` + `@school/ui`. Therefore Vercel install MUST run from the **repo root** (with Root Directory empty `.` or custom root + install from repo root) so npm workspaces link `@school/ui` and `@school/store`.
- **Router Type (`main.jsx` across all 5 apps)**:
  - **All 5 web apps use `HashRouter`** (`react-router-dom`), NOT `BrowserRouter`.
  - Refreshing deep links like `/#/students` or `/#/attendance` loads `/index.html` natively on Vercel without `404` and **does NOT require a `vercel.json` rewrite rule**.
- **Vite Config (`vite.config.js`)**:
  - All apps use `base: './'`.
- **Referrer Policy (`index.html`)**:
  - None of the 5 `index.html` files currently set `<meta name="referrer" ... />`. Adding `<meta name="referrer" content="strict-origin-when-cross-origin" />` hardens external link navigation (in addition to tokens only ever passing in `#sso=...` fragments).

---

## 3. Marketing Portal URLs & Signup -> School Admin Redirect
- **`apps/marketing/src/config.js`**:
  - Currently reads `VITE_SCHOOL_ADMIN_URL`, `VITE_TEACHER_URL`, `VITE_STUDENT_APP_URL` with `http://localhost:*` fallbacks, and is **missing `superAdmin`** (referenced on `AuthPages.jsx:10` as `PORTAL_URLS.superAdmin`).
  - Should read `VITE_SCHOOL_ADMIN_URL`, `VITE_TEACHER_URL`, `VITE_STUDENT_URL` (supporting `VITE_STUDENT_APP_URL` alias), and `VITE_SUPER_ADMIN_URL`, avoiding `localhost` fallbacks in production builds.
- **Signup -> School Admin SSO Flow**:
  1. Marketing `SignupPage` calls `POST /api/v1/public/auth/signup-institution`.
  2. API creates a trial `School`, `PRINCIPAL` user (username `principal`), and overdue platform invoice, returning `{ token, user, school, credentials }`.
  3. Marketing encodes `{ token, user, school }` into a **URL hash fragment** (`#sso=<base64>`) via `buildSsoLaunchUrl(PORTAL_URLS.schoolAdmin, ...)`. Because hashes stay purely client-side, tokens never appear in query strings, Vercel access logs, or HTTP `Referer` headers.
  4. `apps/school-admin` mounts `PortalAuthProvider` (`packages/store/src/ErpContext.jsx`), which immediately executes `consumeSsoLaunchHash(storageKey)` inside its initial `useState` before `HashRouter` reads routes: saves session into `sessionStorage`, then clears `#sso=...` from the browser URL bar via `window.history.replaceState`.
  5. `SchoolGate` checks `status === 'password_change_required'` (`user.mustChangePassword`) — only triggered when an account has `mustChangePassword: true` (e.g. teacher/staff created with a one-time password by the Principal). Note: institution self-signup sets the user's chosen password directly (`mustChangePassword: false`).

---

## 4. API Client Base URL (`packages/ui/src/apiClient.js`)
- `getApiBaseUrl()` resolves in order:
  1. `import.meta.env.VITE_API_URL` (trailing slashes stripped).
  2. `localStorage.getItem('school_erp_api_url')` override.
  3. `window.__API_URL__`.
  4. Localhost dev port heuristic (`5173..5178` -> `:4000`).
  5. `window.location.origin`.
- Setting `VITE_API_URL=https://<render-service>.onrender.com` (note: do **not** append `/api/v1` for the Vite web apps, because web endpoints already call `/api/v1/...`, e.g., `client.post('/api/v1/public/auth/login/teacher', ...)`!).
  - **Important distinction**: Flutter `apps/mobile` expects `--dart-define=API_URL=https://<render-service>.onrender.com/api/v1`, whereas Vite web apps (`packages/ui/src/apiClient.js`) expect `VITE_API_URL=https://<render-service>.onrender.com` (origin without `/api/v1`).

---

## 5. SMS / BullMQ Queue & Upstash Free-Tier Impact
- **Current state**:
  - `server.ts` starts BullMQ `Queue` + `Worker` on boot whenever Redis connects, even if `SMS_WEBHOOK_URL` is blank.
  - BullMQ's idle `Worker` continuously executes `BZPOPMIN` / Lua lock-extension commands against Redis, which can consume **hundreds of thousands to 1M+ commands/month** — exhausting Upstash's free tier (500,000 commands/month) even with 0 active users.
  - Additionally, `bullConnection()` in `smsQueue.ts` omits `tls: {}` when `REDIS_URL` uses `rediss://` (required by Upstash).
- **Planned change**:
  - Add `ENABLE_SMS_QUEUE` (`bool`, default `'false'`) to `env.ts` (`smsQueueEnabled`).
  - Only start BullMQ Queue/Worker when `ENABLE_SMS_QUEUE=true`. When disabled, OTP & fee reminder SMS webhooks safely no-op without `SMS_WEBHOOK_URL` (or dispatch directly if webhook configured), cutting idle Redis polling to **0 commands/sec**.
  - Update `bullConnection()` to pass `tls: u.protocol === 'rediss:' ? {} : undefined` for future Upstash opt-in.

---

## 6. Student / Parent Login Without SMS (Demo OTP `1234`)
- Verified in `apps/api/src/routes/public.routes.ts`:
  - `POST /api/v1/public/auth/otp/send`: when `env.allowDemoOtp && !env.SMS_WEBHOOK_URL` (requires `NODE_ENV !== 'production'`, `ALLOW_DEMO_OTP=true`, and blank `SMS_WEBHOOK_URL`), sets `otp = '1234'` and returns `demoOtp: '1234'` in JSON response. Both `apps/student` and `apps/marketing` display this demo OTP hint on screen.
  - `POST /api/v1/public/auth/login/student`: verifies `otp === '1234'` cleanly when `env.allowDemoOtp` is true (still enforcing the per-phone 5-attempt lockout & 30s cooldown in Redis when Redis is connected).
- Thus Student/Parent login works out-of-the-box without an SMS provider in demo mode.
