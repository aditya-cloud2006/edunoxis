# School ERP Platform

Monorepo separated into two distinct deployment boundaries:

## Part 1 — Private Owner Control Plane (Your Server Only)
- `apps/super-admin` (`@school/super-admin`, port `5175`): Manage onboarded schools, subscription plans, and SaaS billing invoices. Completely isolated from public websites.

## Part 2 — Public Marketing Site & Customer Portals
- `apps/marketing` (`@school/marketing`, port `5177`): Public SaaS website with Services, Solutions, Pricing, About, Guided Demo Request, **Sign Up** (Institution Trial / User Activation), and **Login** (**Login as User** & **Login as Institution**).
- `apps/school-admin` (`@school/school-admin`, port `5174`): Institution console for Principals and office staff.
- `apps/teacher` (`@school/teacher`, port `5176`): Class-scoped faculty workspace.
- `apps/student` (`@school/student`, port `5173`): Student & Parent responsive web portal.
- `apps/mobile`: Native Flutter mobile app (`com.schoolerp.parent`) configured for Google Play Store `.aab` release.

## Backend API & Multi-Tenant Database
- `apps/api` (`@school/api`, port `4000`): Production-ready Express + TypeScript + Prisma REST API with strict `schoolId` tenant isolation derived from signed JWT claims, RBAC enforcement across `SUPER_ADMIN`, `PRINCIPAL`/`ACCOUNTANT`/`LIBRARIAN`/`CLERK`, `TEACHER`, and `STUDENT_PARENT`, Zod validation, Helmet, CORS, rate-limiting, and audit logging.
- `docker-compose.yml`: PostgreSQL 16 service (`postgres:16-alpine`) + optional containerized API service (`--profile full`).

## Shared Packages
- `packages/shared`: Seed data and domain helpers.
- `packages/store`: Centralized persistent ERP context (`@school/store`).
- `packages/ui`: Shared React UI primitives and Apple Liquid Glass light/dark crimson-red theme (`@school/ui`).

## Development Commands

```bash
# 1. Install dependencies & generate Prisma Client
npm install
npm run prisma:generate -w @school/api

# 2. Start PostgreSQL via Docker, migrate schema & seed demo tenants (SVM-01 & LFS-02)
docker compose up -d postgres
npm run prisma:migrate -w @school/api
npm run seed -w @school/api

# 3. Start Backend API & Frontends
npm run dev:api         # http://localhost:4000 (Multi-Tenant REST API)
npm run dev:marketing   # http://localhost:5177 (Public Marketing & Login/Signup)
npm run dev:school      # http://localhost:5174 (School Admin Console)
npm run dev:teacher     # http://localhost:5176 (Teacher Portal)
npm run dev:student     # http://localhost:5173 (Student & Parent Web App)
npm run dev:super       # http://localhost:5175 (Private Super Admin Console)

# 4. Build & Test
npm run build:api       # Compile Backend TypeScript
npm run test:api        # Run Backend JWT/RBAC/tenant security unit tests
npm run build           # Build all 5 web apps
npm run build:demo      # Build standalone single-file HTML demos
```
