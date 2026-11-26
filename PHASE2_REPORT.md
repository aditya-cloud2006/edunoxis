# Edunoxis Phase 2 Implementation Report

## 1. Completed Scope (Commits on `main`)

| Commit | Part | Summary |
|---|---|---|
| `448efd3` | Backend & Part G | Added `File` + `Student.isActive` migrations, AWS S3/R2/MinIO presigned upload router (`/api/v1/files/*`), BullMQ `sms-notifications` queue, `prom-client` `/metrics`, optional Sentry error envelope capture, `prismaRead` read-replica support for reports, missing endpoints (`activate-user`, `school/teachers`, `attendance/summary`, `school/assignments`, `DELETE events/routes`, `school/reports/{fees,defaulters,attendance}`, `teacher/diary`, `attendance/history`, `homework/:id/submissions`, `super` search/revenue trend), `docs/API_MAP.md`, `docs/ATTENDANCE_PARTITIONING.md`, and 34 integration tests. |
| `4290d7c`, `fd03b18` | Part A (`@school/ui`, `@school/store`) | Replaced mock/localStorage state with `createPortalClient` (15s `AbortController` timeout, 1 `GET` network retry, `X-Request-Id`, per-portal session storage, 401/revoked clear, 403 `PASSWORD_CHANGE_REQUIRED` handler, 429 retry hints), `@tanstack/react-query`, `ChangePasswordCard`, `OneTimeSecretBanner`, `LoadingState`, `ErrorState`, `EmptyState`, `PaginationBar`, and optional browser Sentry telemetry (`VITE_SENTRY_DSN`). |
| `464f78d` | Part B (`@school/super-admin`) | Removed hardcoded password & mock store; wired Dashboard (`revenueByMonth`), paginated Schools (search/status filters, one-time Principal `tempPassword` display, edit, suspend/activate), Plans, Payments, Leads, Audit Logs, IP allowlist error UI, and forced password change. |
| `f0d9435` | Part C (`@school/school-admin`) | Wired Dashboard, Students (pagination, search/class/inactive filters, deactivate prompt on `409 IN_USE`), Staff (create/reset one-time `tempPassword`, disable/enable), Classes/Allocations/Timetable, Attendance summary & marking, Fees/Payments ledger & receipts, Results, Assignments & submissions, Notices/Events, Leaves, Transport, Library desk, Helpdesk, Replica-backed Reports + streamed CSV export, Settings, and role-based nav filtering (`PRINCIPAL`, `ACCOUNTANT`, `CLERK`, `LIBRARIAN`). |
| `79f5e92` | Part C2 (`@school/teacher`) | Wired Teacher portal strictly to `/api/v1/teacher/*` (allocated classes/subjects only), forced password change, attendance marking + history, subject-scoped `ExamMark` entry, homework + submissions, diary, timetable, and leaves. |
| `68b2436` | Part D (`@school/student`, `@school/web`) | Removed demo credentials/localStorage state; wired guardian OTP + Google Sign-In, Sibling Switcher (`/student/children`, `/children/switch`), Home overview without fee figures, dedicated Fees screen with server-verified Razorpay Checkout (`order -> verify -> webhook`), Attendance, Homework submission, Results, Diary, Leaves, Transport (`driverName`, `driverPhone`, `stops`), Library, Events, Helpdesk, and Notices. |
| `c23c240` | Part E (`@school/marketing`) | Removed `@school/shared` demo credentials & offline fallbacks; checked `signupEnabled` from `/public/auth/config`, added required strong password field to Institution Signup (without echoing password back), wired Demo Leads to `POST /api/v1/public/leads`, and preserved the fixed full-width top navbar, scroll-spy, and removed `#pricing` / pricing UI. |
| `a10e61f` | Part F (`apps/mobile`) | Deleted `lib/data/seed_data.dart`; added typed JSON models (`lib/data/models.dart`), `http` + `flutter_secure_storage` + `razorpay_flutter`, strict `--dart-define=API_URL` enforcement in `kReleaseMode`, forced password change screen, sibling switcher, cleartext traffic disabled in release manifest (`android/app/src/main/AndroidManifest.xml`) and enabled only in `src/debug/AndroidManifest.xml`, and `MockClient`-backed widget tests. |
| `7c84cb8` | Part H (`CI`, `E2E`, `k6`, `Ops`) | Added Playwright E2E suite (`playwright.config.ts`, `e2e/api-server.ts`, `e2e/smoke.spec.ts`), `loadtest/smoke.js`, backup/restore shell scripts (`scripts/backup-postgres.sh`, `scripts/restore-postgres.sh`), `docs/BACKUP_AND_RESTORE.md`, updated `.github/workflows/ci.yml`, `README.md`, `PRODUCTION_READINESS.md`, and fixed `AttendanceMarker` & `Library` route import caught by E2E. |

---

## 2. Verification Results (Latest Final Run)

All source builds and checks below were re-run after final code changes (`fd03b18`):

- **Web Portals Build (`npm run build`)**: Exit `0`
  - `@school/marketing`: built (`dist/assets/index-CxZaiKFB.js 262.30 kB`)
  - `@school/student`: built (`dist/assets/index-BxzsLiEo.js 249.87 kB`)
  - `@school/school-admin`: built (`dist/assets/index-Dq3mLDI_.js 295.53 kB`)
  - `@school/teacher`: built (`dist/assets/index-CYkskQqT.js 255.37 kB`)
  - `@school/super-admin`: built (`dist/assets/index-DxYJZLcQ.js 255.53 kB`)
  - `@school/web`: built (`dist/assets/index-L0k0E5qQ.js 239.05 kB`)
- **API Build & Typecheck (`npm run build:api` & `npm run typecheck -w @school/api`)**: Exit `0`.
- **Prisma Migration Drift Check (`prisma migrate diff` vs `erp_shadow` & datasource)**: `No difference detected.`
- **API Unit Tests (`npm test -w @school/api`)**: `6/6` passed (`pass 6, fail 0`).
- **API Integration Tests (`npm run test:integration -w @school/api` vs Postgres 16 & Redis 7)**: `34/34` passed (`pass 34, fail 0`).
- **Playwright E2E (`npx playwright test`)**: `5/5` passed (`5 passed (55.3s)`) across Marketing, Super Admin (onboard + one-time temp password), School Admin (Accountant RBAC & Principal admit student), Teacher (attendance & homework), and Student (OTP login, no fees on Home, sibling switcher, HMAC-verified Razorpay checkout).
- **Flutter Analyze (`flutter analyze`)**: `No issues found!`.
- **Flutter Widget Tests (`flutter test`)**: `2/2` (`All tests passed!`) using mocked `http/testing.dart` responses.
- **Security Grep Audit** (`admin@123|teacher@123|super@123|resetDemoData|_v1|seedTeachers|seedStudents|school_erp_token` across all web `src/`, `apps/mobile/lib/`, `packages/store/src/`, `packages/ui/src/`): `ZERO_SECURITY_GREP_MATCHES`.
- **Prod `dist/` Hardcoded Localhost Check** (`localhost:4000|10.0.2.2:4000`): `ZERO_DIST_LOCALHOST`.
- **PostgreSQL Dump & Restore Drill**: `pg_dump` -> `pg_restore` into `erp_restore_drill` succeeded (`2` schools, `3` students, `19` users verified), followed by `DROP DATABASE erp_restore_drill`.

---

## 3. Gaps, Environment Constraints & Security Notes

1. **Android Release APK Build Blocked Locally**:
   - `flutter build apk --release --dart-define=API_URL=https://api.edunoxis.in/api/v1` stalled on `Running Gradle task 'assembleRelease'`. `flutter doctor -v` reported `[X] Android toolchain - cmdline-tools component is missing`, and `apps/mobile/android/key.properties` is not present locally. Install Android SDK Command-line Tools and configure `apps/mobile/android/key.properties` (kept gitignored) before generating signed `.apk`/`.aab` Play Store artifacts.
2. **k6 Load Test Binary Not Installed Locally**:
   - `k6` is not installed in this environment, so `loadtest/smoke.js` was authored and documented (`loadtest/README.md`) but not executed against a staging cluster here.
3. **`npm audit --omit=dev` Transitive Advisories**:
   - Reports 9 vulnerabilities (`5 high`, `4 moderate`): `zod <4.6.6` (breaking major `v4`), `react-router-dom`/`react-router` (`6.x` -> `v7` breaking), `deepmerge-ts` & `effect` (via `@prisma/config`), and `uuid` (via `gaxios`). Deferred major breaking upgrades to avoid destabilizing Zod strict schemas, React Router v6 portals, and Prisma 6; tracked in CI (`--audit-level=critical`).
4. **S3 / Razorpay / SMS External Credentials**:
   - Integration & E2E suites verified AWS SigV4 presign logic, HMAC-SHA256 Razorpay verification, and API routing with test/mock endpoints. Real S3/R2 buckets, live Razorpay keys, and live SMS webhook endpoints must be supplied in production `.env.production`.

---

## 4. Production Deploy Checklist

1. Copy `.env.production.example` to `.env.production` (fill `JWT_SECRET`, `DATABASE_URL`, optional `DATABASE_REPLICA_URL`, `REDIS_URL`, `CORS_ORIGINS`, Razorpay keys, `S3_*`, `SMS_WEBHOOK_URL`, `METRICS_TOKEN`, `SENTRY_DSN`).
2. Build web portals with production `VITE_API_URL=https://api.yourdomain.com` (`npm run build`).
3. Run database migrations: `npm run prisma:deploy -w @school/api`.
4. Provision Platform Owner once via `SEED_SUPER_EMAIL` / `SEED_SUPER_PASSWORD` (`npm run seed -w @school/api`).
5. Start API + worker/reverse proxy (`docker compose -f docker-compose.prod.yml --env-file .env.production up -d`).
6. Build release mobile app only with explicit API URL and keystore:
   `flutter build appbundle --release --dart-define=API_URL=https://api.yourdomain.com/api/v1`
