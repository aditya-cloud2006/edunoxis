# Edunoxis API Endpoint Map (`apps/api`)

Base URL: `/api/v1` (except `/health`, `/ready`, `/metrics` mounted at root).
All error responses follow `{ error: string, code: string, details?: object }`.
Paginated responses return `{ ..., pagination: { page, limit, total, totalPages } }`.

---

## 1. Health, Readiness & Metrics (`apps/api/src/app.ts`)

| Method | Path | Role / Auth | Request | Response |
|---|---|---|---|---|
| `GET` | `/health` | Public | — | `{ status: 'ok' }` |
| `GET` | `/ready` | Public | — | `200 { status: 'ready' }` or `503 { status: 'not_ready' }` |
| `GET` | `/metrics` | Internal (`METRICS_TOKEN` bearer/header or loopback/allowlist) | — | Prometheus text exposition (`text/plain; version=0.0.4`) |

---

## 2. Public & Auth (`apps/api/src/routes/public.routes.ts`)

| Method | Path | Role / Auth | Request Body / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/public/plans` | Public (cached 300s) | — | `{ plans: Plan[] }` |
| `GET` | `/api/v1/public/auth/config` | Public | — | `{ googleEnabled, googleClientId, allowDemoOtp, signupEnabled }` |
| `POST` | `/api/v1/public/leads` | Public (IP cap 10/hr) | `{ name, schoolName?, phone, message? }` | `201 { received: true }` |
| `POST` | `/api/v1/public/auth/otp/send` | Public (30s cooldown, 6/hr cap) | `{ schoolCode, phone }` | `{ sent: true, expiresInSeconds: 300, demoOtp? }` |
| `POST` | `/api/v1/public/auth/login/student` | Public | `{ schoolCode, phone, otp }` | `{ token, user, school, student, children }` |
| `POST` | `/api/v1/public/auth/login/institution` | Public | `{ schoolCode, username, password }` | `{ token, user, school }` |
| `POST` | `/api/v1/public/auth/login/teacher` | Public | `{ schoolCode, username, password }` | `{ token, user, school }` |
| `POST` | `/api/v1/public/auth/login/super` | Public + `requireSuperAdminIp` | `{ username, password }` | `{ token, user }` |
| `GET` | `/api/v1/public/auth/me` | `requireAuth` (allowed even if `mustChangePassword`) | — | `{ user }` |
| `POST` | `/api/v1/public/auth/change-password` | `requireAuth` | `{ currentPassword, newPassword }` | `{ token, changed: true }` |
| `POST` | `/api/v1/public/auth/logout-all` | `requireAuth` | — | `{ loggedOutEverywhere: true }` |
| `POST` | `/api/v1/public/auth/signup-institution` | Public (`SIGNUP_ENABLED`, daily IP cap) | `{ schoolName, city, adminName, email, phone, password, planName? }` | `201 { token, user, school, credentials }` |
| `POST` | `/api/v1/public/auth/google` | Public | `{ idToken, schoolCode?, portal? }` | `{ token, user, school? }` or `{ requiresSchoolSelection, schools }` |
| `POST` | `/api/v1/public/auth/google/signup-institution` | Public (`SIGNUP_ENABLED`, daily IP cap) | `{ idToken, schoolName, city, phone, planName? }` | `201 { token, user, school }` |
| `POST` | `/api/v1/public/auth/activate-user` | Public (IP cap) | `{ schoolCode, role: 'student'\|'teacher', code, phone, email? }` | `{ activated: true, role, name, school }` |

---

## 3. Super Admin (`apps/api/src/routes/super.routes.ts`)

All routes require `requireSuperAdminIp`, `requireAuth`, `requireRole('SUPER_ADMIN')`.

| Method | Path | Role | Request Body / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/super/dashboard` | `SUPER_ADMIN` | — | `{ stats, schools, plans, recentInvoices, revenueByMonth }` |
| `GET` | `/api/v1/super/schools` | `SUPER_ADMIN` | `?page&limit&q&status` | `{ schools, pagination }` |
| `POST` | `/api/v1/super/schools` | `SUPER_ADMIN` | `{ name, city?, planName?, adminName?, adminEmail?, status? }` | `201 { school, credentials: { schoolCode, username, tempPassword } }` |
| `PATCH` | `/api/v1/super/schools/:id` | `SUPER_ADMIN` | `{ name?, city?, planName?, status?, expiryDate? }` | `{ school }` |
| `POST` | `/api/v1/super/schools/:id/toggle-status` | `SUPER_ADMIN` | — | `{ school }` |
| `GET` | `/api/v1/super/plans` | `SUPER_ADMIN` | — | `{ plans }` |
| `PATCH` | `/api/v1/super/plans/:id` | `SUPER_ADMIN` | `{ name?, priceMonthly?, studentLimit?, features? }` | `{ plan }` |
| `GET` | `/api/v1/super/payments` | `SUPER_ADMIN` | `?page&limit&status` | `{ payments, pagination }` |
| `POST` | `/api/v1/super/payments` | `SUPER_ADMIN` | `{ schoolId, planName, amount, status? }` | `201 { invoice }` |
| `POST` | `/api/v1/super/payments/:id/mark-paid` | `SUPER_ADMIN` | — | `{ ok: true }` |
| `GET` | `/api/v1/super/leads` | `SUPER_ADMIN` | `?page&limit` | `{ leads, pagination }` |
| `GET` | `/api/v1/super/audit-logs` | `SUPER_ADMIN` | `?page&limit&schoolId` | `{ logs, pagination }` |

---

## 4. School Admin (`apps/api/src/routes/school.routes.ts`)

All routes require `requireAuth`, `blockIfPasswordChangeRequired`, `requireTenant`, `requireRole('PRINCIPAL','ACCOUNTANT','LIBRARIAN','CLERK')`.

| Method | Path | Role | Request Body / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/school/dashboard` | Any school staff (money fields filtered to Principal/Accountant) | — | `{ stats, notices }` |
| `GET` | `/api/v1/school/settings` | Any school staff | — | `{ school }` |
| `PATCH` | `/api/v1/school/settings` | `PRINCIPAL` | `{ academicYear?, name?, city? }` | `{ school }` |
| `GET` | `/api/v1/school/students` | `PRINCIPAL, CLERK, ACCOUNTANT, LIBRARIAN` | `?page&limit&q&classId&includeInactive` | `{ students, pagination }` |
| `POST` | `/api/v1/school/students` | `PRINCIPAL, CLERK` | `{ name, classId, guardianName, guardianPhone, routeId? }` | `201 { student }` |
| `PATCH` | `/api/v1/school/students/:id` | `PRINCIPAL, CLERK` | `{ name?, classId?, guardianName?, guardianPhone?, routeId?, roll?, isActive? }` | `{ student }` |
| `DELETE` | `/api/v1/school/students/:id` | `PRINCIPAL` | — | `204` or `409 IN_USE` |
| `GET` | `/api/v1/school/teachers` | `PRINCIPAL, CLERK` | — | `{ teachers }` |
| `GET` | `/api/v1/school/classes` | Any school staff | — | `{ classes }` |
| `POST` | `/api/v1/school/classes` | `PRINCIPAL, CLERK` | `{ name, classTeacherId? }` | `201 { classSection }` |
| `PUT` | `/api/v1/school/allocation/:classId` | `PRINCIPAL, CLERK` | `{ classTeacherId?, subjects?: [{ subject, teacherId }] }` | `{ ok: true }` |
| `GET` | `/api/v1/school/timetable/:classId` | Any school staff | — | `{ slots }` |
| `PUT` | `/api/v1/school/timetable/:classId` | `PRINCIPAL, CLERK` | `{ day, time, subject, teacherId? }` | `{ slot }` |
| `GET` | `/api/v1/school/staff` | `PRINCIPAL` | — | `{ staff }` |
| `POST` | `/api/v1/school/staff` | `PRINCIPAL` | `{ name, role, subject?, phone?, email? }` | `201 { staff, tempPassword }` |
| `POST` | `/api/v1/school/staff/:id/reset-password` | `PRINCIPAL` | — | `{ tempPassword }` |
| `PATCH` | `/api/v1/school/staff/:id` | `PRINCIPAL` | `{ status }` | `{ ok: true }` |
| `GET` | `/api/v1/school/attendance` | `PRINCIPAL, CLERK` | `?date&classId` | `{ date, records }` |
| `GET` | `/api/v1/school/attendance/summary` | `PRINCIPAL, CLERK` | `?date` | `{ date, summary }` |
| `PUT` | `/api/v1/school/attendance` | `PRINCIPAL, CLERK` | `{ classId, date, marks: Record<studentId, 'PRESENT'\|'ABSENT'> }` | `{ ok: true, count }` |
| `GET` | `/api/v1/school/fees` | `PRINCIPAL, ACCOUNTANT` | `?page&limit&status&month&classId&q` | `{ fees, totals, pagination }` |
| `GET` | `/api/v1/school/fees/:id/payments` | `PRINCIPAL, ACCOUNTANT` | — | `{ payments }` |
| `POST` | `/api/v1/school/fees/collect` | `PRINCIPAL, ACCOUNTANT` | `{ feeId, amount, mode? }` | `201 { fee, payment }` |
| `POST` | `/api/v1/school/fees/generate` | `PRINCIPAL, ACCOUNTANT` | `{ month, amount, dueDate, classId? }` | `201 { created, skipped }` |
| `GET` | `/api/v1/school/results` | `PRINCIPAL, CLERK` | `?exam&classId` | `{ examName, academicYear, results }` |
| `GET` | `/api/v1/school/assignments` | `PRINCIPAL, CLERK` | `?page&limit&classId` | `{ assignments, pagination }` |
| `POST` | `/api/v1/school/assignments` | `PRINCIPAL, CLERK` | `{ classId, title, subject, dueDate, teacherId? }` | `201 { assignment }` |
| `GET` | `/api/v1/school/assignments/:id/submissions` | `PRINCIPAL, CLERK` | — | `{ assignment, students }` |
| `GET` | `/api/v1/school/notices` | Any school staff | `?page&limit` | `{ notices, pagination }` |
| `POST` | `/api/v1/school/notices` | `PRINCIPAL, CLERK` | `{ title, body, audience? }` | `201 { notice }` |
| `DELETE` | `/api/v1/school/notices/:id` | `PRINCIPAL, CLERK` | — | `204` |
| `GET` | `/api/v1/school/events` | Any school staff | — | `{ events }` |
| `POST` | `/api/v1/school/events` | `PRINCIPAL, CLERK` | `{ title, date, type? }` | `201 { event }` |
| `DELETE` | `/api/v1/school/events/:id` | `PRINCIPAL, CLERK` | — | `204` |
| `GET` | `/api/v1/school/leaves` | `PRINCIPAL, CLERK` | `?page&limit&status` | `{ leaves, pagination }` |
| `PATCH` | `/api/v1/school/leaves/:id` | `PRINCIPAL` | `{ status: 'APPROVED'\|'REJECTED' }` | `{ ok: true }` |
| `GET` | `/api/v1/school/routes` | `PRINCIPAL, CLERK` | — | `{ routes }` |
| `POST` | `/api/v1/school/routes` | `PRINCIPAL, CLERK` | `{ name, busNumber, driverName?, driverPhone?, pickupTime?, dropTime?, stops? }` | `201 { route }` |
| `DELETE` | `/api/v1/school/routes/:id` | `PRINCIPAL, CLERK` | — | `204` |
| `GET` | `/api/v1/school/library/catalog` | `PRINCIPAL, LIBRARIAN` | `?page&limit` | `{ books, pagination }` |
| `POST` | `/api/v1/school/library/books` | `PRINCIPAL, LIBRARIAN` | `{ title, author, category, copies }` | `201 { book }` |
| `GET` | `/api/v1/school/library/issues` | `PRINCIPAL, LIBRARIAN` | `?page&limit&status` | `{ issues, pagination }` |
| `POST` | `/api/v1/school/library/issues` | `PRINCIPAL, LIBRARIAN` | `{ bookId, studentId, dueDate }` | `201 { issue }` |
| `POST` | `/api/v1/school/library/issues/:id/return` | `PRINCIPAL, LIBRARIAN` | — | `{ ok: true }` |
| `GET` | `/api/v1/school/helpdesk` | `PRINCIPAL, CLERK` | `?page&limit` | `{ tickets, pagination }` |
| `POST` | `/api/v1/school/helpdesk/:id/reply` | `PRINCIPAL, CLERK` | `{ reply }` | `{ ok: true }` |
| `GET` | `/api/v1/school/reports/fees` | `PRINCIPAL, ACCOUNTANT` | `?page&limit&status&classId&format=csv` | Paginated JSON or streamed `text/csv` |
| `GET` | `/api/v1/school/reports/defaulters` | `PRINCIPAL, ACCOUNTANT` | `?page&limit&classId&format=csv` | Paginated JSON or streamed `text/csv` |
| `GET` | `/api/v1/school/reports/attendance` | `PRINCIPAL, CLERK` | `?date&classId&format=csv` | Paginated JSON or streamed `text/csv` |

---

## 5. Teacher (`apps/api/src/routes/teacher.routes.ts`)

All routes require `requireAuth`, `blockIfPasswordChangeRequired`, `requireTenant`, `requireRole('TEACHER')`.

| Method | Path | Role | Request Body / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/teacher/classes` | `TEACHER` | — | `{ allocations, classTeacherClasses }` |
| `GET` | `/api/v1/teacher/classes/:classId/students` | `TEACHER` (assigned class) | — | `{ students }` |
| `GET` | `/api/v1/teacher/timetable` | `TEACHER` | — | `{ slots }` |
| `GET` | `/api/v1/teacher/classes/:classId/attendance` | `TEACHER` (assigned class) | `?date` | `{ date, records }` |
| `GET` | `/api/v1/teacher/classes/:classId/attendance/history` | `TEACHER` (assigned class) | `?limit` | `{ history }` |
| `PUT` | `/api/v1/teacher/classes/:classId/attendance` | `TEACHER` (assigned class) | `{ date, marks }` | `{ ok: true, count }` |
| `GET` | `/api/v1/teacher/classes/:classId/marks` | `TEACHER` (assigned class) | `?exam&subject` | `{ marks }` |
| `PUT` | `/api/v1/teacher/classes/:classId/marks` | `TEACHER` (allocated subject) | `{ examName, subject, maxScore?, scores }` | `{ ok: true, count }` |
| `GET` | `/api/v1/teacher/homework` | `TEACHER` | `?page&limit` | `{ assignments, pagination }` |
| `POST` | `/api/v1/teacher/homework` | `TEACHER` (allocated subject) | `{ classId, title, subject, dueDate }` | `201 { assignment }` |
| `GET` | `/api/v1/teacher/homework/:id/submissions` | `TEACHER` (owner) | — | `{ assignment, students }` |
| `GET` | `/api/v1/teacher/diary` | `TEACHER` | `?page&limit` | `{ diary, pagination }` |
| `POST` | `/api/v1/teacher/diary` | `TEACHER` (assigned class) | `{ classId, subject, toStudentId?, toLabel, text }` | `201 { entry }` |
| `GET` | `/api/v1/teacher/leaves` | `TEACHER` | — | `{ myLeaves, studentLeaves }` |
| `POST` | `/api/v1/teacher/leaves` | `TEACHER` | `{ leaveType, fromDate, toDate, reason? }` | `201 { leave }` |
| `PATCH` | `/api/v1/teacher/leaves/student/:id` | `TEACHER` (class teacher) | `{ status: 'APPROVED'\|'REJECTED' }` | `{ leave }` |
| `GET` | `/api/v1/teacher/notices` | `TEACHER` | — | `{ notices }` |

---

## 6. Student / Parent (`apps/api/src/routes/student.routes.ts`)

All routes require `requireAuth`, `blockIfPasswordChangeRequired`, `requireTenant`, `requireRole('STUDENT_PARENT')`.

| Method | Path | Role | Request Body / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/student/children` | `STUDENT_PARENT` | — | `{ children, activeStudentId }` |
| `POST` | `/api/v1/student/children/switch` | `STUDENT_PARENT` | `{ studentId }` | `{ token, student }` |
| `GET` | `/api/v1/student/overview` | `STUDENT_PARENT` | — | `{ student, pendingHomeworkCount, notices, timetable }` (no fee fields) |
| `GET` | `/api/v1/student/attendance` | `STUDENT_PARENT` | `?page&limit` | `{ records, pagination }` |
| `GET` | `/api/v1/student/fees` | `STUDENT_PARENT` | `?page&limit` | `{ fees, pagination, onlinePaymentsEnabled, razorpayKeyId? }` |
| `POST` | `/api/v1/student/fees/:id/order` | `STUDENT_PARENT` | `{}` (strict empty) | `201 { orderId, amount, currency, keyId }` |
| `POST` | `/api/v1/student/fees/verify` | `STUDENT_PARENT` | `{ orderId, paymentId, signature }` | `{ fee, receiptNo }` |
| `GET` | `/api/v1/student/homework` | `STUDENT_PARENT` | `?page&limit` | `{ homework, pagination }` |
| `POST` | `/api/v1/student/homework/:id/submit` | `STUDENT_PARENT` | — | `201 { submission }` |
| `GET` | `/api/v1/student/results` | `STUDENT_PARENT` | — | `{ results }` |
| `GET` | `/api/v1/student/diary` | `STUDENT_PARENT` | `?page&limit` | `{ diary, pagination }` |
| `GET` | `/api/v1/student/leaves` | `STUDENT_PARENT` | — | `{ leaves }` |
| `POST` | `/api/v1/student/leaves` | `STUDENT_PARENT` | `{ fromDate, toDate, reason }` | `201 { leave }` |
| `GET` | `/api/v1/student/library` | `STUDENT_PARENT` | — | `{ issues }` |
| `GET` | `/api/v1/student/events` | `STUDENT_PARENT` | — | `{ events }` |
| `GET` | `/api/v1/student/helpdesk` | `STUDENT_PARENT` | — | `{ tickets }` |
| `POST` | `/api/v1/student/helpdesk` | `STUDENT_PARENT` | `{ message }` | `201 { ticket }` |
| `GET` | `/api/v1/student/notices` | `STUDENT_PARENT` | — | `{ notices }` |

---

## 7. Files (`apps/api/src/routes/files.routes.ts`)

Mounted at `/api/v1/files`. Requires `requireAuth`, `blockIfPasswordChangeRequired`, `requireTenant`.

| Method | Path | Role | Request Body / Query | Response |
|---|---|---|---|---|
| `POST` | `/api/v1/files/presign-upload` | `PRINCIPAL, CLERK, TEACHER, STUDENT_PARENT` | `{ fileName, mimeType, sizeBytes, category }` | `201 { file, uploadUrl, method: 'PUT', headers }` |
| `POST` | `/api/v1/files/:id/confirm` | Uploader (same `schoolId`) | `{}` | `{ file }` |
| `GET` | `/api/v1/files/:id/download` | Same `schoolId` | — | `{ downloadUrl, file }` |
| `GET` | `/api/v1/files` | `PRINCIPAL, CLERK, TEACHER` | `?page&limit&category` | `{ files, pagination }` |

---

## 8. Webhooks (`apps/api/src/routes/webhook.routes.ts`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `POST` | `/api/v1/webhooks/razorpay` | HMAC-SHA256 (`x-razorpay-signature` over raw body) | Razorpay webhook payload | `{ ok: true }` or `{ ignored: true }` |
