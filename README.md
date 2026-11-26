# Edunoxis School ERP Platform

Production multi-tenant School ERP monorepo with strict tenant isolation, RBAC, Postgres 16 + Redis 7 backend, React + TanStack Query web portals, and native Flutter mobile app.

## Applications
- `apps/api` (`@school/api`, port `4000`) — Express + TypeScript + Prisma + BullMQ + Prometheus REST API
- `apps/marketing` (`@school/marketing`, port `5177`) — Public website, Demo Leads, Trial Signup, User Activation & SSO Login
- `apps/super-admin` (`@school/super-admin`, port `5175`) — Private Platform Control Plane
- `apps/school-admin` (`@school/school-admin`, port `5174`) — Institution Office & Principal Console
- `apps/teacher` (`@school/teacher`, port `5176`) — Class & Subject-Scoped Faculty Portal
- `apps/student` (`@school/student`, port `5173`) — Student & Parent Web Portal
- `apps/web` (`@school/web`, port `5178`) — Mobile Frame Preview (Student + Teacher)
- `apps/mobile` — Native Flutter Android/iOS App (`com.schoolerp.parent`)

## Local Development

```bash
# 1. Install dependencies & generate Prisma Client
npm install
npm run prisma:generate -w @school/api

# 2. Start Postgres + Redis containers & run migrations + dev seed
docker compose up -d
npm run prisma:deploy -w @school/api
npm run seed -w @school/api

# 3. Start backend & portals
npm run dev:api
npm run dev:marketing
npm run dev:school
npm run dev:teacher
npm run dev:student
npm run dev:super
npm run dev:web
```

## Verification Commands

```bash
npm run typecheck -w @school/api
npm test -w @school/api
TEST_DATABASE_URL="..." TEST_REDIS_URL="..." npm run test:integration -w @school/api
npm run build
npx playwright test
```

## Documentation
- [API Endpoint Map](docs/API_MAP.md)
- [Backup & Restore Runbook](docs/BACKUP_AND_RESTORE.md)
- [Attendance Partitioning Plan](docs/ATTENDANCE_PARTITIONING.md)
- [Production Readiness](PRODUCTION_READINESS.md)
- [k6 Load Testing](loadtest/README.md)
