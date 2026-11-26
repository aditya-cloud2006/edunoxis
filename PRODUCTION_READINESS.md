# Edunoxis — Production Readiness Status (Phase 2 Complete)

## Architecture Summary
Edunoxis is a multi-tenant school management SaaS platform with strict `schoolId` tenant isolation, RBAC enforcement, Redis-backed rate limits/OTP/session caches, S3/R2 presigned uploads, BullMQ background SMS dispatch, Prometheus telemetry (`/metrics`), and Sentry error capture.

### Portals & Applications
- **API (`apps/api`, port `4000`)**: Express + TypeScript + Prisma 6 + Postgres 16 + Redis 7.
- **Marketing (`apps/marketing`, port `5177`)**: Public marketing showcase, guided demo requests (`POST /api/v1/public/leads`), Institution Trial Signup (`signupEnabled` gated), User Activation (`POST /api/v1/public/auth/activate-user`), and SSO Login launcher.
- **Super Admin Console (`apps/super-admin`, port `5175`)**: Platform owner control plane (IP-allowlisted), dashboard revenue trends, tenant onboarding with one-time generated Principal credentials, plan edits, SaaS billing, leads, and security audit logs.
- **School Admin Console (`apps/school-admin`, port `5174`)**: Role-scoped institutional ERP (`PRINCIPAL`, `ACCOUNTANT`, `CLERK`, `LIBRARIAN`) with forced password-change gate, staff management, paginated student directory & soft deactivation, classes/allocations/timetable, attendance register, fee invoices + atomic receipt ledger, exam results overview, assignments, notices/events, leaves, transport, library desk, helpdesk, replica-backed reports + CSV exports.
- **Teacher Portal (`apps/teacher`, port `5176`)**: Strictly scoped to allocated classes and subjects (`CLASS_FORBIDDEN` / `SUBJECT_FORBIDDEN` enforced by backend), daily attendance + history, subject marks entry, homework & submission roster, student diary notes, timetable, and leaves.
- **Student & Parent Portal (`apps/student`, port `5173`) & Mobile Web (`apps/web`, port `5178`)**: Guardian OTP / Google login, sibling switcher (`POST /api/v1/student/children/switch`), zero fee figures on Home overview, explicit Fees screen with Razorpay Checkout (`order -> verify -> webhook`), attendance log, homework completion, report cards, diary, leaves, transport, library, events, and helpdesk.
- **Mobile App (`apps/mobile`)**: Flutter app (`com.schoolerp.parent`) wired to production `API_URL` (`--dart-define=API_URL=...`), `flutter_secure_storage`, `razorpay_flutter` checkout, and `usesCleartextTraffic="false"` in release manifest.

## Scale & Infrastructure Checklist
- Run `npm run prisma:deploy -w @school/api` on every deploy.
- Point `DATABASE_URL` at PgBouncer / primary Postgres and optionally set `DATABASE_REPLICA_URL` for heavy `/school/reports/*` queries.
- Supply `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (and `S3_ENDPOINT` for R2/MinIO) to enable presigned document/image uploads.
- Supply `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` for online parent fee collection.
- Supply `SMS_WEBHOOK_URL` so OTP & alert jobs dispatched by the BullMQ `sms-notifications` worker deliver real SMS messages.
- Protect `/metrics` in production via `METRICS_TOKEN` Bearer/header authentication or `SUPER_ADMIN_IP_ALLOWLIST`.
- Schedule daily `scripts/backup-postgres.sh` plus Managed Postgres WAL/PITR; run periodic restore drills per `docs/BACKUP_AND_RESTORE.md`.
