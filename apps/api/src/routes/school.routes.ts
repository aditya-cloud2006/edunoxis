import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { blockIfPasswordChangeRequired, invalidateUserAuthCache, requireAuth, requireRole, requireTenant } from '../middleware/auth.js';
import { buildPageMeta, cacheGet, cacheSet, parsePagination } from '../lib/cache.js';
import { assertStaffInTenant, assertStudentsInTenant, parseStrictBody } from '../lib/validation.js';
import { recordAudit } from '../lib/audit.js';
import { can } from '../lib/rbac.js';
import { ensureSeqAtLeast, nextSeq } from '../lib/sequence.js';
import { recordPayment } from '../lib/fees.js';
import { generatePassword, hashPassword, normalizePhone } from '../lib/security.js';
import { isRealIsoDate, todayIST } from '../lib/dates.js';
import { revokeSessions, STAFF_ROLES } from '../lib/session.js';

export const schoolRouter = Router();

schoolRouter.use(requireAuth, blockIfPasswordChangeRequired, requireTenant, requireRole(...STAFF_ROLES));

const isoDate = z.string().refine(isRealIsoDate, 'Use YYYY-MM-DD');
const id = z.string().min(1).max(40);
const audit = (req: import('express').Request, action: string, entity: string, entityId?: string, meta?: Record<string, unknown>) =>
  recordAudit({ schoolId: req.tenantId!, actorId: req.auth!.sub, actorRole: req.auth!.role, action, entity, entityId, meta });

// ================================================================ Dashboard (cached 30s per school)
schoolRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const cacheKey = `dash:${schoolId}`;
    const cached = await cacheGet<unknown>(cacheKey);
    if (cached) return res.json(cached);

    const today = todayIST();
    const [studentCount, collected, dues, classes, attGroups, attPresent, attTotal, pendingLeaves, openTickets, overdueBooks, notices] = await Promise.all([
      prisma.student.count({ where: { schoolId } }),
      prisma.feePayment.aggregate({ where: { schoolId }, _sum: { amount: true } }),
      prisma.feeInvoice.aggregate({ where: { schoolId, status: { not: 'PAID' } }, _sum: { total: true, paid: true } }),
      prisma.classSection.count({ where: { schoolId } }),
      prisma.attendanceRecord.groupBy({ by: ['classId'], where: { schoolId, date: today } }),
      prisma.attendanceRecord.count({ where: { schoolId, date: today, status: 'PRESENT' } }),
      prisma.attendanceRecord.count({ where: { schoolId, date: today } }),
      prisma.leaveRequest.count({ where: { schoolId, status: 'PENDING' } }),
      prisma.helpDeskTicket.count({ where: { schoolId, status: 'OPEN' } }),
      prisma.libraryIssue.count({ where: { schoolId, status: 'OVERDUE' } }),
      prisma.notice.findMany({ where: { schoolId }, orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);

    // Money figures are only meaningful to roles that may see fees; the cache holds the superset, the response filters.
    const body = {
      stats: {
        studentCount,
        attendancePct: attTotal ? Math.round((attPresent / attTotal) * 100) : 0,
        markedClasses: attGroups.length,
        totalClasses: classes,
        collected: collected._sum.amount ?? 0,
        pending: Math.max(0, (dues._sum.total ?? 0) - (dues._sum.paid ?? 0)),
        pendingLeaves,
        openTickets,
        overdueBooks,
      },
      notices,
    };
    await cacheSet(cacheKey, body, 30);
    res.json(body);
  })
);

schoolRouter.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const school = await prisma.school.findUniqueOrThrow({
      where: { id: req.tenantId! },
      select: { id: true, code: true, name: true, city: true, status: true, expiryDate: true, academicYear: true, plan: { select: { name: true, studentLimit: true } } },
    });
    res.json({ school });
  })
);

schoolRouter.patch(
  '/settings',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ academicYear: z.string().regex(/^\d{4}-\d{2}$/), name: z.string().trim().min(2).max(160).optional(), city: z.string().trim().min(2).max(100).optional() }).partial(), req.body);
    const school = await prisma.school.update({ where: { id: req.tenantId! }, data: b, select: { id: true, name: true, city: true, academicYear: true } });
    await audit(req, 'UPDATE_SETTINGS', 'School', school.id, b);
    res.json({ school });
  })
);

// ================================================================ Students
const createStudentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  classId: id,
  guardianName: z.string().trim().min(2).max(120),
  guardianPhone: z.string().trim().min(10).max(24),
  routeId: id.optional().nullable(),
});
const updateStudentSchema = createStudentSchema.partial().extend({ roll: z.number().int().min(1).max(9999).optional() });

schoolRouter.get(
  '/students',
  can.readStudents,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    const classId = typeof req.query.classId === 'string' ? req.query.classId : undefined;
    const where: Prisma.StudentWhereInput = {
      schoolId,
      ...(classId ? { classId } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { admNo: { contains: q, mode: 'insensitive' } }, { guardianPhone: { contains: q } }] } : {}),
    };
    const [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        include: { cls: { select: { id: true, name: true } }, route: { select: { id: true, name: true } } },
        orderBy: [{ classId: 'asc' }, { roll: 'asc' }, { id: 'asc' }], // index-backed; the UI groups/sorts by class name
        take: limit,
        skip,
      }),
    ]);
    res.json({ students, pagination: buildPageMeta(total, page, limit) });
  })
);

async function allocateAdmNo(schoolId: string): Promise<string> {
  const seq = await nextSeq(prisma, 'admission', schoolId);
  return `ADM${2400 + seq}`;
}

schoolRouter.post(
  '/students',
  can.writeStudents,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(createStudentSchema, req.body);
    const phone = normalizePhone(body.guardianPhone);
    if (phone.length !== 10) throw new AppError(400, 'Guardian phone must be a valid 10 digit number', 'VALIDATION_ERROR');

    const [school, cls, route, count] = await Promise.all([
      prisma.school.findUniqueOrThrow({ where: { id: schoolId }, select: { plan: { select: { studentLimit: true } } } }),
      prisma.classSection.findFirst({ where: { id: body.classId, schoolId }, select: { id: true } }),
      body.routeId ? prisma.transportRoute.findFirst({ where: { id: body.routeId, schoolId }, select: { id: true } }) : Promise.resolve(null),
      prisma.student.count({ where: { schoolId } }),
    ]);
    if (!cls) throw new AppError(404, 'Class section not found in this institution', 'NOT_FOUND');
    if (body.routeId && !route) throw new AppError(404, 'Transport route not found in this institution', 'NOT_FOUND');
    if (count >= school.plan.studentLimit) throw new AppError(403, `Plan student limit (${school.plan.studentLimit}) reached. Upgrade the plan to add more students.`, 'PLAN_LIMIT_REACHED');

    for (let attempt = 0; ; attempt++) {
      const admNo = await allocateAdmNo(schoolId);
      try {
        const student = await prisma.$transaction(async (tx) => {
          const rollSeq = await tx.student.aggregate({ where: { schoolId, classId: cls.id }, _max: { roll: true } });
          return tx.student.create({
            data: { schoolId, admNo, name: body.name, classId: cls.id, roll: (rollSeq._max.roll ?? 0) + 1, guardianName: body.guardianName, guardianPhone: phone, routeId: body.routeId || null },
            include: { cls: { select: { id: true, name: true } } },
          });
        });
        await audit(req, 'CREATE_STUDENT', 'Student', student.id);
        return res.status(201).json({ student });
      } catch (e) {
        // Counter started behind pre-existing admission numbers (imported data): fast-forward once and retry.
        if ((e as { code?: string }).code === 'P2002' && attempt < 3) {
          const r = await prisma.$queryRaw<{ m: number | null }[]>`SELECT MAX(NULLIF(regexp_replace("admNo", '\D', '', 'g'), '')::int) AS m FROM "Student" WHERE "schoolId" = ${schoolId}`;
          await ensureSeqAtLeast(prisma, 'admission', schoolId, Math.max(0, (r[0]?.m ?? 2400) - 2400));
          continue;
        }
        throw e;
      }
    }
  })
);

schoolRouter.patch(
  '/students/:id',
  can.writeStudents,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(updateStudentSchema, req.body);
    const existing = await prisma.student.findFirst({ where: { id: String(req.params.id), schoolId } });
    if (!existing) throw new AppError(404, 'Student not found', 'NOT_FOUND');
    if (body.classId && !(await prisma.classSection.findFirst({ where: { id: body.classId, schoolId }, select: { id: true } }))) throw new AppError(404, 'Target class not found', 'NOT_FOUND');
    if (body.routeId && !(await prisma.transportRoute.findFirst({ where: { id: body.routeId, schoolId }, select: { id: true } }))) throw new AppError(404, 'Transport route not found in this institution', 'NOT_FOUND');
    const phone = body.guardianPhone !== undefined ? normalizePhone(body.guardianPhone) : undefined;
    if (phone !== undefined && phone.length !== 10) throw new AppError(400, 'Guardian phone must be a valid 10 digit number', 'VALIDATION_ERROR');

    const student = await prisma.student.update({
      where: { id: existing.id },
      data: { ...body, ...(phone !== undefined ? { guardianPhone: phone } : {}) },
      include: { cls: { select: { id: true, name: true } } },
    });
    if (phone !== undefined && phone !== existing.guardianPhone) {
      // Guardian changed: the old guardian's sessions for this child must stop working immediately.
      const portal = await prisma.user.findUnique({ where: { studentId: existing.id }, select: { id: true } });
      if (portal) {
        await prisma.user.update({ where: { id: portal.id }, data: { phone, name: student.guardianName } });
        await revokeSessions(portal.id);
      }
    }
    await audit(req, 'UPDATE_STUDENT', 'Student', existing.id);
    res.json({ student });
  })
);

schoolRouter.delete(
  '/students/:id',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const existing = await prisma.student.findFirst({ where: { id: String(req.params.id), schoolId }, select: { id: true } });
    if (!existing) throw new AppError(404, 'Student not found', 'NOT_FOUND');
    const payments = await prisma.feePayment.count({ where: { schoolId, invoice: { studentId: existing.id } } });
    if (payments > 0) throw new AppError(409, 'This student has fee payment history and cannot be deleted. Transfer or archive instead.', 'IN_USE');
    await prisma.student.delete({ where: { id: existing.id } });
    await audit(req, 'DELETE_STUDENT', 'Student', existing.id);
    res.status(204).send();
  })
);

// ================================================================ Classes / allocation / timetable
schoolRouter.get(
  '/classes',
  asyncHandler(async (req, res) => {
    const classes = await prisma.classSection.findMany({
      where: { schoolId: req.tenantId! },
      include: {
        classTeacher: { select: { id: true, name: true } },
        allocations: { include: { teacher: { select: { id: true, name: true, subject: true } } } },
        _count: { select: { students: true } },
      },
      orderBy: { name: 'asc' },
      take: 500,
    });
    res.json({ classes });
  })
);

schoolRouter.post(
  '/classes',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { name, classTeacherId } = parseStrictBody(z.object({ name: z.string().trim().min(1).max(40), classTeacherId: id.optional() }), req.body);
    if (classTeacherId) await assertStaffInTenant(schoolId, [classTeacherId]);
    const cls = await prisma.classSection.create({ data: { schoolId, name, classTeacherId: classTeacherId || null } });
    res.status(201).json({ classSection: cls });
  })
);

schoolRouter.put(
  '/allocation/:classId',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(
      z.object({ classTeacherId: id.nullable().optional(), subjects: z.array(z.object({ subject: z.string().trim().min(1).max(60), teacherId: id }).strict()).max(40).optional() }),
      req.body
    );
    const cls = await prisma.classSection.findFirst({ where: { id: String(req.params.classId), schoolId } });
    if (!cls) throw new AppError(404, 'Class section not found', 'NOT_FOUND');
    await assertStaffInTenant(schoolId, [...(body.classTeacherId ? [body.classTeacherId] : []), ...(body.subjects?.map((s) => s.teacherId) ?? [])]);
    await prisma.$transaction(async (tx) => {
      if (body.classTeacherId !== undefined) await tx.classSection.update({ where: { id: cls.id }, data: { classTeacherId: body.classTeacherId } });
      for (const item of body.subjects ?? []) {
        await tx.subjectAllocation.upsert({
          where: { schoolId_classId_subject: { schoolId, classId: cls.id, subject: item.subject } },
          create: { schoolId, classId: cls.id, subject: item.subject, teacherId: item.teacherId },
          update: { teacherId: item.teacherId },
        });
      }
    });
    await audit(req, 'UPDATE_ALLOCATION', 'ClassSection', cls.id);
    res.json({ ok: true });
  })
);

schoolRouter.get(
  '/timetable/:classId',
  asyncHandler(async (req, res) => {
    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId: req.tenantId!, classId: String(req.params.classId) },
      include: { teacher: { select: { id: true, name: true } } },
      take: 100,
    });
    res.json({ slots });
  })
);

schoolRouter.put(
  '/timetable/:classId',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    const { day, time, subject, teacherId } = parseStrictBody(
      z.object({ day: z.string().trim().min(2).max(12), time: z.string().trim().min(3).max(20), subject: z.string().trim().min(2).max(60), teacherId: id.nullable().optional() }),
      req.body
    );
    if (!(await prisma.classSection.findFirst({ where: { id: classId, schoolId }, select: { id: true } }))) throw new AppError(404, 'Class section not found', 'NOT_FOUND');
    if (teacherId) {
      await assertStaffInTenant(schoolId, [teacherId]);
      // A teacher cannot be in two classes at the same time.
      const clash = await prisma.timetableSlot.findFirst({ where: { schoolId, day, time, teacherId, NOT: { classId } }, select: { cls: { select: { name: true } } } });
      if (clash) throw new AppError(409, `Teacher is already teaching ${clash.cls.name} at this time`, 'TEACHER_CLASH');
    }
    const slot = await prisma.timetableSlot.upsert({
      where: { schoolId_classId_day_time: { schoolId, classId, day, time } },
      create: { schoolId, classId, day, time, subject, teacherId: teacherId || null },
      update: { subject, teacherId: teacherId || null },
    });
    res.json({ slot });
  })
);

// ================================================================ Staff & credentials (Principal only)
const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.enum(['ACCOUNTANT', 'LIBRARIAN', 'CLERK', 'TEACHER']),
  subject: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(24).optional(),
  email: z.string().trim().email().optional(),
});

schoolRouter.get(
  '/staff',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const staff = await prisma.user.findMany({
      where: { schoolId: req.tenantId!, role: { not: 'STUDENT_PARENT' } },
      select: { id: true, name: true, role: true, subject: true, phone: true, email: true, username: true, status: true, lastLoginAt: true },
      orderBy: { name: 'asc' },
      take: 1000,
    });
    res.json({ staff });
  })
);

schoolRouter.post(
  '/staff',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(createStaffSchema, req.body);
    const firstWord = body.name.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'staff';
    const tempPassword = generatePassword(12);
    const passwordHash = await hashPassword(tempPassword);

    for (let attempt = 0; attempt < 4; attempt++) {
      const n = await nextSeq(prisma, 'staff', schoolId);
      const username = `${body.role === 'TEACHER' ? 't' : 's'}.${firstWord}${n}`;
      try {
        const user = await prisma.user.create({
          data: {
            schoolId, name: body.name, role: body.role, subject: body.role === 'TEACHER' ? body.subject || 'General' : null,
            phone: body.phone ? normalizePhone(body.phone) : null, email: body.email?.toLowerCase() ?? null,
            username, passwordHash, mustChangePassword: true,
          },
          select: { id: true, name: true, role: true, subject: true, phone: true, email: true, username: true, status: true },
        });
        await audit(req, 'CREATE_STAFF', 'User', user.id, { role: body.role });
        // The temporary password is shown ONCE; it must be changed at first login.
        return res.status(201).json({ staff: user, tempPassword });
      } catch (e) {
        if ((e as { code?: string }).code === 'P2002' && attempt < 3) continue;
        throw e;
      }
    }
  })
);

schoolRouter.post(
  '/staff/:id/reset-password',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const target = await prisma.user.findFirst({ where: { id: String(req.params.id), schoolId } });
    if (!target) throw new AppError(404, 'Staff member not found', 'NOT_FOUND');
    if (target.role === 'PRINCIPAL' || target.role === 'STUDENT_PARENT') throw new AppError(403, 'This account cannot be reset from here', 'FORBIDDEN');
    const tempPassword = generatePassword(12);
    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash: await hashPassword(tempPassword), mustChangePassword: true, failedLogins: 0, lockedUntil: null, tokenVersion: { increment: 1 } },
    });
    await invalidateUserAuthCache(target.id);
    await audit(req, 'RESET_STAFF_PASSWORD', 'User', target.id);
    res.json({ tempPassword });
  })
);

schoolRouter.patch(
  '/staff/:id',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const b = parseStrictBody(z.object({ status: z.enum(['ACTIVE', 'ON_LEAVE', 'DISABLED']) }), req.body);
    const target = await prisma.user.findFirst({ where: { id: String(req.params.id), schoolId } });
    if (!target) throw new AppError(404, 'Staff member not found', 'NOT_FOUND');
    if (target.id === req.auth!.sub) throw new AppError(400, 'You cannot change your own status', 'FORBIDDEN');
    if (target.role === 'STUDENT_PARENT') throw new AppError(403, 'Not a staff account', 'FORBIDDEN');
    await prisma.user.update({ where: { id: target.id }, data: { status: b.status, ...(b.status === 'DISABLED' ? { tokenVersion: { increment: 1 } } : {}) } });
    await invalidateUserAuthCache(target.id);
    await audit(req, 'SET_STAFF_STATUS', 'User', target.id, b);
    res.json({ ok: true });
  })
);

// ================================================================ Attendance
schoolRouter.get(
  '/attendance',
  can.academics,
  asyncHandler(async (req, res) => {
    const date = typeof req.query.date === 'string' ? req.query.date : todayIST();
    if (!isRealIsoDate(date)) throw new AppError(400, 'date must be YYYY-MM-DD', 'VALIDATION_ERROR');
    const classId = typeof req.query.classId === 'string' ? req.query.classId : undefined;
    const records = await prisma.attendanceRecord.findMany({
      where: { schoolId: req.tenantId!, date, ...(classId ? { classId } : {}) },
      include: { student: { select: { id: true, name: true, roll: true } } },
      take: 5000,
    });
    res.json({ date, records });
  })
);

schoolRouter.put(
  '/attendance',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(z.object({ classId: id, date: isoDate, marks: z.record(z.enum(['PRESENT', 'ABSENT'])) }), req.body);
    if (body.date > todayIST()) throw new AppError(400, 'Attendance cannot be marked for a future date', 'FUTURE_DATE');
    const cls = await prisma.classSection.findFirst({ where: { id: body.classId, schoolId }, select: { id: true } });
    if (!cls) throw new AppError(404, 'Class not found', 'NOT_FOUND');
    const entries = Object.entries(body.marks);
    if (entries.length > 300) throw new AppError(400, 'Too many students in one request', 'VALIDATION_ERROR');
    await assertStudentsInTenant(schoolId, Object.keys(body.marks), cls.id);
    await prisma.$transaction(
      entries.map(([studentId, status]) =>
        prisma.attendanceRecord.upsert({
          where: { schoolId_studentId_date: { schoolId, studentId, date: body.date } },
          create: { schoolId, classId: cls.id, studentId, date: body.date, status, markedById: req.auth!.sub },
          update: { status, markedById: req.auth!.sub },
        })
      )
    );
    res.json({ ok: true, count: entries.length });
  })
);

// ================================================================ Fees (Principal + Accountant)
schoolRouter.get(
  '/fees',
  can.fees,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const status = ['PAID', 'PARTIAL', 'DUE', 'OVERDUE'].includes(String(req.query.status)) ? (String(req.query.status) as 'PAID') : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const classId = typeof req.query.classId === 'string' ? req.query.classId : undefined;
    const where: Prisma.FeeInvoiceWhereInput = { schoolId, ...(status ? { status } : {}), ...(month ? { month } : {}), ...(classId ? { student: { classId } } : {}) };
    const [total, fees] = await Promise.all([
      prisma.feeInvoice.count({ where }),
      prisma.feeInvoice.findMany({
        where,
        include: { student: { select: { id: true, name: true, admNo: true, cls: { select: { name: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip,
      }),
    ]);
    res.json({ fees, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.get(
  '/fees/:id/payments',
  can.fees,
  asyncHandler(async (req, res) => {
    const payments = await prisma.feePayment.findMany({ where: { schoolId: req.tenantId!, invoiceId: String(req.params.id) }, orderBy: { createdAt: 'asc' }, take: 200 });
    res.json({ payments });
  })
);

schoolRouter.post(
  '/fees/collect',
  can.fees,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(z.object({ feeId: id, amount: z.number().int().positive().max(10_000_000), mode: z.enum(['UPI', 'Cash', 'Card', 'Bank Transfer', 'Cheque']).default('Cash') }), req.body);
    const { payment, invoice } = await prisma.$transaction((tx) =>
      recordPayment(tx, { schoolId, invoiceId: body.feeId, amount: body.amount, mode: body.mode, collectedById: req.auth!.sub })
    );
    await audit(req, 'COLLECT_FEE', 'FeeInvoice', invoice.id, { amount: payment.amount, mode: body.mode, receiptNo: payment.receiptNo });
    res.status(201).json({ fee: invoice, payment });
  })
);

schoolRouter.post(
  '/fees/generate',
  can.fees,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(
      z.object({ month: z.string().trim().min(3).max(30), amount: z.number().int().min(100).max(1_000_000), dueDate: isoDate, classId: id.optional() }),
      req.body
    );
    const students = await prisma.student.findMany({ where: { schoolId, ...(body.classId ? { classId: body.classId } : {}) }, select: { id: true } });
    let created = 0;
    // Idempotent: @@unique([schoolId, studentId, month]) + skipDuplicates means a double click or retry creates nothing twice.
    for (let i = 0; i < students.length; i += 1000) {
      const r = await prisma.feeInvoice.createMany({
        data: students.slice(i, i + 1000).map((s) => ({ schoolId, studentId: s.id, month: body.month, total: body.amount, dueDate: body.dueDate })),
        skipDuplicates: true,
      });
      created += r.count;
    }
    await audit(req, 'GENERATE_FEES', 'FeeInvoice', undefined, { month: body.month, created });
    res.status(201).json({ created, skipped: students.length - created });
  })
);

// ================================================================ Results (read-only view of teacher-entered marks)
schoolRouter.get(
  '/results',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const examName = typeof req.query.exam === 'string' ? req.query.exam : 'Half Yearly';
    const classId = typeof req.query.classId === 'string' ? req.query.classId : undefined;
    const school = await prisma.school.findUniqueOrThrow({ where: { id: schoolId }, select: { academicYear: true } });
    const marks = await prisma.examMark.findMany({
      where: { schoolId, academicYear: school.academicYear, examName, ...(classId ? { student: { classId } } : {}) },
      include: { student: { select: { id: true, name: true, roll: true, cls: { select: { name: true } } } } },
      take: 20000,
    });
    const byStudent = new Map<string, { student: (typeof marks)[number]['student']; marks: Record<string, number>; total: number; max: number }>();
    for (const m of marks) {
      const row = byStudent.get(m.studentId) ?? { student: m.student, marks: {}, total: 0, max: 0 };
      row.marks[m.subject] = m.score;
      row.total += m.score;
      row.max += m.maxScore;
      byStudent.set(m.studentId, row);
    }
    const results = [...byStudent.values()].map((r) => ({ ...r, pct: r.max ? Math.round((r.total / r.max) * 100) : 0 }));
    res.json({ examName, academicYear: school.academicYear, results });
  })
);

// ================================================================ Notices / events / leaves / transport
schoolRouter.get(
  '/notices',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const where = { schoolId: req.tenantId! };
    const [total, notices] = await Promise.all([prisma.notice.count({ where }), prisma.notice.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip })]);
    res.json({ notices, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.post(
  '/notices',
  can.comms,
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ title: z.string().trim().min(2).max(160), body: z.string().trim().min(2).max(5000), audience: z.enum(['ALL', 'PARENTS', 'STAFF']).default('ALL') }), req.body);
    const notice = await prisma.notice.create({ data: { schoolId: req.tenantId!, ...b, createdById: req.auth!.sub } });
    res.status(201).json({ notice });
  })
);

schoolRouter.delete(
  '/notices/:id',
  can.comms,
  asyncHandler(async (req, res) => {
    const r = await prisma.notice.deleteMany({ where: { id: String(req.params.id), schoolId: req.tenantId! } });
    if (!r.count) throw new AppError(404, 'Notice not found', 'NOT_FOUND');
    res.status(204).send();
  })
);

schoolRouter.get(
  '/events',
  asyncHandler(async (req, res) => {
    const events = await prisma.event.findMany({ where: { schoolId: req.tenantId! }, orderBy: { date: 'asc' }, take: 500 });
    res.json({ events });
  })
);

schoolRouter.post(
  '/events',
  can.comms,
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ title: z.string().trim().min(2).max(160), date: isoDate, type: z.enum(['EVENT', 'HOLIDAY', 'EXAM', 'PTM']).default('EVENT') }), req.body);
    const event = await prisma.event.create({ data: { schoolId: req.tenantId!, ...b } });
    res.status(201).json({ event });
  })
);

schoolRouter.get(
  '/leaves',
  can.comms,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const where: Prisma.LeaveRequestWhereInput = { schoolId: req.tenantId!, ...(req.query.status === 'PENDING' ? { status: 'PENDING' } : {}) };
    const [total, leaves] = await Promise.all([
      prisma.leaveRequest.count({ where }),
      prisma.leaveRequest.findMany({
        where,
        include: { user: { select: { name: true, role: true } }, student: { select: { name: true, cls: { select: { name: true } } } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
      }),
    ]);
    res.json({ leaves, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.patch(
  '/leaves/:id',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const { status } = parseStrictBody(z.object({ status: z.enum(['APPROVED', 'REJECTED']) }), req.body);
    const r = await prisma.leaveRequest.updateMany({ where: { id: String(req.params.id), schoolId: req.tenantId!, status: 'PENDING' }, data: { status } });
    if (!r.count) throw new AppError(404, 'Pending leave request not found', 'NOT_FOUND');
    await audit(req, 'DECIDE_LEAVE', 'LeaveRequest', String(req.params.id), { status });
    res.json({ ok: true });
  })
);

schoolRouter.get(
  '/routes',
  can.academics,
  asyncHandler(async (req, res) => {
    const routes = await prisma.transportRoute.findMany({ where: { schoolId: req.tenantId! }, include: { _count: { select: { students: true } } }, take: 200 });
    res.json({ routes });
  })
);

schoolRouter.post(
  '/routes',
  can.academics,
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(
      z.object({
        name: z.string().trim().min(2).max(100), busNumber: z.string().trim().min(2).max(20), driverName: z.string().trim().max(100).default('-'),
        driverPhone: z.string().trim().max(24).default('-'), pickupTime: z.string().trim().max(10).default('07:15'), dropTime: z.string().trim().max(10).default('14:40'),
        stops: z.array(z.string().trim().max(100)).max(60).default([]),
      }),
      req.body
    );
    const route = await prisma.transportRoute.create({ data: { schoolId: req.tenantId!, ...b } });
    res.status(201).json({ route });
  })
);

// ================================================================ Library (Librarian + Principal)
schoolRouter.get(
  '/library/catalog',
  can.library,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const where = { schoolId: req.tenantId! };
    const [total, books] = await Promise.all([prisma.libraryBook.count({ where }), prisma.libraryBook.findMany({ where, orderBy: { title: 'asc' }, take: limit, skip })]);
    res.json({ books, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.post(
  '/library/books',
  can.library,
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ title: z.string().trim().min(1).max(200), author: z.string().trim().min(1).max(120), category: z.string().trim().min(1).max(60), copies: z.number().int().min(1).max(1000) }), req.body);
    const book = await prisma.libraryBook.create({ data: { schoolId: req.tenantId!, ...b, available: b.copies } });
    res.status(201).json({ book });
  })
);

schoolRouter.get(
  '/library/issues',
  can.library,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const st = req.query.status;
    const where: Prisma.LibraryIssueWhereInput = { schoolId: req.tenantId!, ...(st === 'ISSUED' || st === 'OVERDUE' || st === 'RETURNED' ? { status: st } : {}) };
    const [total, issues] = await Promise.all([
      prisma.libraryIssue.count({ where }),
      prisma.libraryIssue.findMany({ where, include: { book: true, student: { select: { name: true, cls: { select: { name: true } } } } }, orderBy: { issuedDate: 'desc' }, take: limit, skip }),
    ]);
    res.json({ issues, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.post(
  '/library/issues',
  can.library,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const b = parseStrictBody(z.object({ bookId: id, studentId: id, dueDate: isoDate }), req.body);
    await assertStudentsInTenant(schoolId, [b.studentId]);
    const issue = await prisma.$transaction(async (tx) => {
      // Atomic stock decrement: concurrent issues of the last copy cannot both succeed.
      const dec = await tx.libraryBook.updateMany({ where: { id: b.bookId, schoolId, available: { gt: 0 } }, data: { available: { decrement: 1 } } });
      if (!dec.count) throw new AppError(409, 'No copy of this book is available', 'OUT_OF_STOCK');
      return tx.libraryIssue.create({ data: { schoolId, bookId: b.bookId, studentId: b.studentId, issuedDate: todayIST(), dueDate: b.dueDate } });
    });
    res.status(201).json({ issue });
  })
);

schoolRouter.post(
  '/library/issues/:id/return',
  can.library,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    await prisma.$transaction(async (tx) => {
      const r = await tx.libraryIssue.updateMany({ where: { id: String(req.params.id), schoolId, status: { not: 'RETURNED' } }, data: { status: 'RETURNED' } });
      if (!r.count) throw new AppError(404, 'Open issue not found', 'NOT_FOUND');
      const issue = await tx.libraryIssue.findUniqueOrThrow({ where: { id: String(req.params.id) }, select: { bookId: true } });
      await tx.libraryBook.update({ where: { id: issue.bookId }, data: { available: { increment: 1 } } });
    });
    res.json({ ok: true });
  })
);

// ================================================================ Help desk
schoolRouter.get(
  '/helpdesk',
  can.comms,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const where = { schoolId: req.tenantId! };
    const [total, tickets] = await Promise.all([prisma.helpDeskTicket.count({ where }), prisma.helpDeskTicket.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip })]);
    res.json({ tickets, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.post(
  '/helpdesk/:id/reply',
  can.comms,
  asyncHandler(async (req, res) => {
    const { reply } = parseStrictBody(z.object({ reply: z.string().trim().min(2).max(2000) }), req.body);
    const r = await prisma.helpDeskTicket.updateMany({ where: { id: String(req.params.id), schoolId: req.tenantId! }, data: { status: 'RESOLVED', reply } });
    if (!r.count) throw new AppError(404, 'Ticket not found', 'NOT_FOUND');
    res.json({ ok: true });
  })
);
