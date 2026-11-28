# School Admin Attendance Overview — Step 0 Codebase Notes

Read and verified directly against the current repository before implementation.

---

## 1. What Exists Today
### Backend (`apps/api`)
- **Prisma Schema (`apps/api/prisma/schema.prisma`)**:
  - `AttendanceStatus` enum currently defines `PRESENT | ABSENT` (no `LATE` or `LEAVE` enum values).
  - `AttendanceRecord` stores `schoolId`, `classId`, `studentId`, `date` (ISO `YYYY-MM-DD` string in `Asia/Kolkata` via `todayIST()`), `status`, `markedById`, `updatedAt`.
  - Existing constraints/indexes: `@@unique([schoolId, studentId, date])` and `@@index([schoolId, classId, date])`. Note that `(schoolId, classId, date)` has `classId` before `date`, so whole-school queries filtering by `(schoolId, date)` across all classes cannot efficiently seek on `date` without a `(schoolId, date, classId)` composite index.
- **RBAC & Dates (`apps/api/src/lib/rbac.ts`, `lib/dates.ts`)**:
  - `can.academics` grants `PRINCIPAL` and `CLERK` (and blocks `TEACHER`, `ACCOUNTANT`, `LIBRARIAN`, `STUDENT_PARENT` with `403`).
  - `todayIST()` and `isRealIsoDate()` handle IST calendar dates safely independent of server OS timezone.
- **School Routes (`apps/api/src/routes/school.routes.ts`)**:
  - `GET /api/v1/school/attendance/summary?date=`: groups `AttendanceRecord` by `['classId', 'status']`, returns `{ date, summary[] }` (`cls`, `classTeacher`, `total`, `present`, `absent`, `marked`), without school-wide KPI totals, `PARTIAL` state detection, `markedBy`/`markedAt`, future-date rejection, pagination, trend/month heat-map, absentees list, or CSV export.
  - `GET /api/v1/school/attendance?classId=&date=`: raw `findMany` up to 5000 rows for editing.
  - `PUT /api/v1/school/attendance`: upserts `{ classId, date, marks }` for active students in the school, rejects `date > todayIST()`.
  - `GET /api/v1/school/reports/attendance?date=&format=csv`: legacy report endpoint without `markedStatus`, teacher metadata, or school-wide summary.
- **Teacher Routes (`apps/api/src/routes/teacher.routes.ts`)**:
  - Class-scoped `GET /classes/:classId/attendance`, `GET /classes/:classId/attendance/history`, `PUT /classes/:classId/attendance`. Unchanged.
- **Integration Tests (`apps/api/test/integration.test.ts`)**:
  - Tests `AttendanceRecord_schoolId_studentId_date_key`, tenant isolation on `PUT /school/attendance`, future/invalid date rejection on teacher attendance, and basic `GET /school/attendance/summary` + `/reports/attendance`.

### Frontend (`apps/school-admin` & `packages/ui`)
- **Store Hooks (`apps/school-admin/src/SchoolStore.jsx`)**:
  - Has `useSchoolAttendanceSummary(date)`, `useSchoolAttendanceRecords(classId, date)`, `useSchoolClasses()`, `useSchoolStudents()`, and `saveAttendance` mutation (using `@tanstack/react-query`).
- **Attendance Page (`apps/school-admin/src/SchoolCorePages.jsx`)**:
  - Renders a basic split view: left card lists classes (`presentP / absentA` or `PENDING`), right card embeds `<AttendanceMarker>` (`packages/ui/src/AttendanceMarker.jsx`) for one class at a time.
  - Missing: previous/today/next date bar, 5 school-wide summary cards + progress bar, pending classes clickable banner, full searchable/filterable/sortable all-classes table (with mobile cards at 360px), class drill-down drawer/panel with guardian phone tap-to-call & leave note, school-wide "Absent today" tab + CSV, 7-day trend SVG chart & month heat-map tab, and A4 landscape print stylesheet.

---

## 2. Implementation Plan
1. **Schema & Migration**: Add `@@index([schoolId, date, classId])` on `AttendanceRecord` in `apps/api/prisma/schema.prisma` and generate an idempotent Prisma SQL migration; verify SQL query plan on PostgreSQL (`EXPLAIN`) uses the index.
2. **Backend Read Endpoints (`apps/api/src/routes/school.routes.ts`, `can.academics`)**:
   - `GET /api/v1/school/attendance/overview?date=`: SQL-aggregated summary + `classes[]` (`MARKED | PARTIAL | NOT_MARKED`, `markedBy`, `markedAt`, `percent`), counting `isActive = true` students. Rejects invalid/future dates.
   - `GET /api/v1/school/attendance/absentees?date=&classId=&q=&page=&limit=`: paginated absent students with guardian phone, roll no, class, and approved leave note if present.
   - `GET /api/v1/school/attendance/class/:classId?date=`: tenant-verified class summary + student-wise roster with absent students sorted first, guardian phones, and approved-leave notes.
   - `GET /api/v1/school/attendance/trend?from=&to=`: SQL-aggregated daily attendance % (max 31 days).
   - `GET /api/v1/school/attendance/month?month=YYYY-MM`: SQL-aggregated class x day % matrix for the month heat-map.
   - `GET /api/v1/school/attendance/overview.csv?date=`: CSV export matching `/attendance/overview` totals (plus `/attendance/absentees.csv?date=` for absent list CSV).
   - Keep existing `GET/PUT /school/attendance`, `GET /school/attendance/summary`, and `GET /school/reports/attendance` intact for backward compatibility.
3. **API Integration Tests (`apps/api/test/integration.test.ts`)**:
   - Verify overview totals, `NOT_MARKED` vs `PARTIAL` vs `MARKED`, tenant isolation (`404`/`403`), RBAC (`TEACHER`, `STUDENT_PARENT`, `ACCOUNTANT`, `LIBRARIAN` -> `403`, `CLERK`/`PRINCIPAL` -> `200`), pagination bounds, future date & >31-day range rejection, class roster detail, trend & month heat-map, and CSV parity with JSON totals.
4. **School Admin Frontend (`apps/school-admin/src/SchoolStore.jsx`, new `AttendanceOverviewPage.jsx`, `SchoolCorePages.jsx`, `packages/ui/src/styles.css`)**:
   - Add TanStack Query hooks (`keepPreviousData`, refetch on focus, per-date keys) and update `saveAttendance` invalidation.
   - Build the full Principal-friendly Attendance page: date stepper bar, 5 summary KPI cards + progress bar, clickable pending-classes banner, searchable/filterable/sortable all-classes table + 360px mobile cards, class detail side drawer (with "Edit attendance" + confirmation calling `PUT /api/v1/school/attendance` with audit logging), "Absent today" tab with CSV download, "Trend & Heat-map" tab with dependency-free SVG chart + month matrix, and A4 landscape print styles.
5. **Verification & Playwright E2E**:
   - Verify numbers against demo seed (`SVM-01`, 30 students across 4 classes).
   - Add Playwright E2E test covering Principal login -> Attendance overview -> `"Not marked yet"` filter -> class detail drawer, plus 360px mobile + desktop + light/dark verification.
