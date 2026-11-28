# Attendance Overview Implementation Report

## 1. Summary

Implemented a Principal-friendly whole-school daily **Attendance Overview** feature across `@school/api`, `@school/school-admin`, and `@school/ui`:

- **Whole-school daily KPI summary**: Total Students, Present, Absent, Late / On Leave (showing Not marked count), and Attendance % with SVG ring and progress bar, plus a clickable pending-classes banner (`"X of Y classes have marked attendance. Z classes are pending"`).
- **All-Classes register & 360px mobile cards**: Date switcher (`← Prev`, `<input type="date" max={TODAY}>`, `Today`, `Next →`), search, status filters (`All`, `Marked`, `Partial`, `Not marked yet`, `Pending`, `Low (<75%)`), sorting (`Class name`, `Lowest % first`, `Most absent`), sticky desktop table, responsive 360px mobile cards, authenticated CSV download, and A4 landscape `@media print` view.
- **Class detail drawer**: Slide-over drawer showing class attendance summary, absent students highlighted first, guardian tap-to-call `tel:` links, approved student leave notes, and Principal/Clerk `"Edit attendance"` flow backed by `ConfirmModal` and audit logging (`UPDATE_ATTENDANCE`).
- **Absent Today tab**: School-wide paginated list of absent students grouped by class with search, class filter, `tel:` links, approved leave badge, and authenticated CSV export.
- **Trends & Month Map tab**: 7-day / 30-day SVG bar + line attendance trend chart and clickable monthly heat-map matrix with percentage legend.

---

## 2. Files Added & Updated

### Backend & Database (`apps/api`)
- `apps/api/prisma/schema.prisma` & `apps/api/prisma/migrations/20261128000000_attendance_school_date_class_idx/migration.sql` — added composite index `@@index([schoolId, date, classId])` on `AttendanceRecord` (`"AttendanceRecord_schoolId_date_classId_idx"`), applied to both local dev and test PostgreSQL databases.
- `apps/api/src/lib/attendance.ts` — added `parseValidatedDate`, `parseDateRange` (max 31-day window, rejects future dates `> todayIST()`), `getSchoolAttendanceOverview` (SQL aggregation per class), `getSchoolAttendanceTrend`, `getSchoolAttendanceMonth`, and `getApprovedLeaveNotesMap`.
- `apps/api/src/routes/school.routes.ts` — added `can.academics` (`PRINCIPAL` / `CLERK`) endpoints:
  - `GET /api/v1/school/attendance/overview`
  - `GET /api/v1/school/attendance/overview.csv`
  - `GET /api/v1/school/attendance/absentees`
  - `GET /api/v1/school/attendance/absentees.csv`
  - `GET /api/v1/school/attendance/class/:classId`
  - `GET /api/v1/school/attendance/trend`
  - `GET /api/v1/school/attendance/month`
  - Added audit logging (`UPDATE_ATTENDANCE`) on `PUT /api/v1/school/attendance`.
- `apps/api/test/integration.test.ts` — verified new composite index existence, SQL totals, `MARKED` / `PARTIAL` / `NOT_MARKED` classification, absentees pagination, class drill-down ordering, trend/month endpoints, future/range validation, CSV output, tenant isolation, and RBAC (`403` for unauthorized roles).

### Frontend (`packages/ui` & `apps/school-admin`)
- `packages/ui/src/styles.css` — added A4 landscape `@media print` styling and `.att-*` classes for KPI grid (including 2-up `< 560px` layout), pending banner, toolbar, sticky desktop table, `<= 720px` mobile cards, status chips, percentage bars, slide-over drawer, absent row highlight, and monthly heatmap.
- `apps/school-admin/src/SchoolStore.jsx` — added TanStack Query hooks `useSchoolAttendanceOverview`, `useSchoolAttendanceAbsentees`, `useSchoolAttendanceClassDetail`, `useSchoolAttendanceTrend`, and `useSchoolAttendanceMonth`, and extended `saveAttendance.onSuccess` query invalidations.
- `apps/school-admin/src/AttendanceOverviewPage.jsx` — new Principal Attendance page implementation.
- `apps/school-admin/src/SchoolCorePages.jsx` — re-exported `Attendance` from `./AttendanceOverviewPage.jsx`.
- `apps/school-admin/index.html` — added inline data-URI favicon to eliminate `/favicon.ico` 404 console errors.

### Documentation & E2E Tests
- `docs/ATTENDANCE_NOTES.md` — initial schema/route audit notes.
- `e2e/attendance.spec.ts` — Playwright E2E test covering Principal login, KPIs/banner checks, `"Not marked yet"` filter, class drawer (absent-first sorting, leave note, `tel:` link, edit + `ConfirmModal` save), `"Absent Today"` tab, `"Trends & Month Map"` tab, Light/Dark theme toggle, 360px mobile overflow check, and console/network/page error assertions.
- `docs/screenshots/` — captured E2E screenshots:
  - `docs/screenshots/attendance-desktop-light.png`
  - `docs/screenshots/attendance-desktop-dark.png`
  - `docs/screenshots/attendance-drawer-light.png`
  - `docs/screenshots/attendance-mobile-dark.png`

---

## 3. Verification Results

| Check | Command | Result |
|---|---|---|
| Workspace production build | `npm run build` | Passed (`@school/marketing`, `@school/student`, `@school/school-admin`, `@school/teacher`, `@school/super-admin`, `@school/web`) |
| API build & typecheck | `npm run build -w @school/api` & `npm run typecheck -w @school/api` | Passed (0 errors) |
| API security unit tests | `npm run test -w @school/api` | Passed (`6/6` passed, `0` failed, `0` skipped) |
| API PostgreSQL + Redis integration tests | `npm run test:integration -w @school/api` (`TEST_REDIS_URL=redis://localhost:6380/15`, `TEST_DATABASE_URL=.../school_erp_test`) | Passed (`35/35` passed, `0` failed, `0` skipped in `5943.7ms`) |
| Demo seed & SQL parity (`SVM-01`) | `npm run seed:demo -w @school/api` + PostgreSQL count vs `getSchoolAttendanceOverview` | `parityOk: true` for both `2026-11-28` (`30` students, `4` classes, `0P/0A`) and marked weekday `2026-11-27` (`30` students, `4` classes, `27P/3A`, `90%`) |
| Playwright E2E suite | `npx playwright test` | Passed (`6/6` passed across `e2e/attendance.spec.ts` and `e2e/smoke.spec.ts` in `32.2s`, 0 page/console/4xx errors) |

---

## 4. Notes & Known Scope

- `AttendanceStatus` in Prisma currently supports `PRESENT` and `ABSENT`; accordingly, `Late / On Leave` aggregates `0` while approved leave details appear inline via `LeaveRequest` correlation (`"Approved leave: <reason>"`).
- `docs/screenshots/attendance-mobile-dark.png` was captured immediately after saving attendance inside the drawer, showing both the responsive 360px cards and confirmation toast.
