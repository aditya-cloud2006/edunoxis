import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma, prismaRead } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { blockIfPasswordChangeRequired, invalidateSchoolAuthCache, invalidateUserAuthCache, requireAuth, requireRole, requireTenant } from '../middleware/auth.js';
import { buildPageMeta, cacheGet, cacheSet, parsePagination } from '../lib/cache.js';
import { assertStaffInTenant, assertStudentsInTenant, parseStrictBody } from '../lib/validation.js';
import { recordAudit } from '../lib/audit.js';
import { can } from '../lib/rbac.js';
import { ensureSeqAtLeast, nextSeq } from '../lib/sequence.js';
import { recordPayment } from '../lib/fees.js';
import { generatePassword, hashPassword, normalizePhone } from '../lib/security.js';
import { isRealIsoDate, todayIST } from '../lib/dates.js';
import { revokeSessions, STAFF_ROLES } from '../lib/session.js';
import {
  contrastRatioWithWhite,
  hasNoHtmlMarkup,
  invalidateSchoolBrandingCache,
  isSafeHttpsImageUrl,
  isValidHexColor,
  resolveSchoolBranding,
} from '../lib/branding.js';
import {
  getApprovedLeaveNotesMap,
  getSchoolAttendanceMonth,
  getSchoolAttendanceOverview,
  getSchoolAttendanceTrend,
  parseDateRange,
  parseValidatedDate,
} from '../lib/attendance.js';

export const schoolRouter = Router();

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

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
    const canSeeMoney = req.auth!.role === 'PRINCIPAL' || req.auth!.role === 'ACCOUNTANT';
    const cacheKey = `dash:${schoolId}`;
    let body = await cacheGet<{ stats: Record<string, unknown>; notices: unknown[] }>(cacheKey);
    if (!body) {
      const today = todayIST();
      const [studentCount, collected, dues, classes, attGroups, attPresent, attTotal, pendingLeaves, openTickets, overdueBooks, notices] = await Promise.all([
        prisma.student.count({ where: { schoolId, isActive: true } }),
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

      body = {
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
    }

    // Money figures are only returned to roles authorized to view fees (PRINCIPAL, ACCOUNTANT).
    if (!canSeeMoney) {
      const { collected: _c, pending: _p, ...safeStats } = body.stats;
      return res.json({ stats: safeStats, notices: body.notices });
    }
    res.json(body);
  })
);

schoolRouter.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const school = await prisma.school.findUniqueOrThrow({
      where: { id: req.tenantId! },
      select: {
        id: true, code: true, name: true, displayName: true, shortName: true, tagline: true,
        logoFileId: true, logoUrl: true, institutionType: true, brandColor: true,
        city: true, status: true, expiryDate: true, academicYear: true,
        plan: { select: { name: true, studentLimit: true } },
      },
    });
    const branding = await resolveSchoolBranding(school);
    res.json({
      school: {
        ...branding,
        expiryDate: school.expiryDate,
        academicYear: school.academicYear,
        plan: school.plan,
      },
    });
  })
);

schoolRouter.patch(
  '/settings',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ academicYear: z.string().regex(/^\d{4}-\d{2}$/), name: z.string().trim().min(2).max(160).optional(), city: z.string().trim().min(2).max(100).optional() }).partial(), req.body);
    const school = await prisma.school.update({
      where: { id: req.tenantId! },
      data: b,
      select: { id: true, code: true, name: true, city: true, academicYear: true },
    });
    await invalidateSchoolBrandingCache(school.id, school.code);
    await audit(req, 'UPDATE_SETTINGS', 'School', school.id, b);
    res.json({ school });
  })
);

const updateBrandingSchema = z.object({
  displayName: z.string().trim().min(2).max(120).refine(hasNoHtmlMarkup, 'HTML characters are not allowed').optional(),
  shortName: z.string().trim().min(1).max(16).refine(hasNoHtmlMarkup, 'HTML characters are not allowed').optional(),
  tagline: z.string().trim().max(160).refine(hasNoHtmlMarkup, 'HTML characters are not allowed').nullable().optional(),
  brandColor: z.string().trim().max(16).nullable().optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  logoFileId: z.string().trim().max(40).nullable().optional(),
});

schoolRouter.patch(
  '/branding',
  can.principalOnly,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(updateBrandingSchema, req.body);
    const data: Prisma.SchoolUpdateInput = {};

    if (body.displayName !== undefined) data.displayName = body.displayName;
    if (body.shortName !== undefined) data.shortName = body.shortName.toUpperCase();
    if (body.tagline !== undefined) data.tagline = body.tagline ? body.tagline : null;

    if (body.brandColor !== undefined) {
      if (!body.brandColor) {
        data.brandColor = null;
      } else {
        const hex = body.brandColor.toLowerCase();
        if (!isValidHexColor(hex)) {
          throw new AppError(400, 'Brand color must be a 6-digit hex code like #B91C1C', 'VALIDATION_ERROR');
        }
        if (contrastRatioWithWhite(hex) < 4.5) {
          throw new AppError(
            400,
            'Brand color is too light and fails white-text contrast requirements (>= 4.5:1)',
            'VALIDATION_ERROR'
          );
        }
        data.brandColor = hex;
      }
    }

    if (body.logoFileId !== undefined) {
      if (!body.logoFileId) {
        data.logoFileId = null;
      } else {
        const file = await prisma.file.findFirst({
          where: { id: body.logoFileId, schoolId, category: 'BRANDING', status: 'READY' },
          select: { id: true, mimeType: true, sizeBytes: true },
        });
        if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.mimeType) || file.sizeBytes > 1 * 1024 * 1024) {
          throw new AppError(400, 'Logo file must be a confirmed PNG, JPEG, or WebP upload (max 1 MB) for this institution', 'INVALID_LOGO_FILE');
        }
        data.logoFileId = file.id;
        data.logoUrl = null;
      }
    }

    if (body.logoUrl !== undefined) {
      if (!body.logoUrl) {
        data.logoUrl = null;
      } else if (!isSafeHttpsImageUrl(body.logoUrl)) {
        throw new AppError(400, 'Logo URL must be an https:// image link and cannot be SVG', 'VALIDATION_ERROR');
      } else {
        data.logoUrl = body.logoUrl;
        data.logoFileId = null;
      }
    }

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data,
    });

    await invalidateSchoolBrandingCache(updated.id, updated.code);
    await invalidateSchoolAuthCache(updated.id);
    await audit(req, 'UPDATE_BRANDING', 'School', updated.id, {
      displayName: updated.displayName,
      shortName: updated.shortName,
      brandColor: updated.brandColor,
      hasLogo: Boolean(updated.logoFileId || updated.logoUrl),
    });

    res.json({ school: await resolveSchoolBranding(updated) });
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
const updateStudentSchema = createStudentSchema.partial().extend({
  roll: z.number().int().min(1).max(9999).optional(),
  isActive: z.boolean().optional(),
});

schoolRouter.get(
  '/students',
  can.readStudents,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    const classId = typeof req.query.classId === 'string' ? req.query.classId : undefined;
    const includeInactive = req.query.includeInactive === 'true';
    const where: Prisma.StudentWhereInput = {
      schoolId,
      ...(includeInactive ? {} : { isActive: true }),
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
    if (body.isActive === false) {
      const portal = await prisma.user.findUnique({ where: { studentId: existing.id }, select: { id: true } });
      if (portal) {
        await prisma.user.update({ where: { id: portal.id }, data: { status: 'DISABLED' } });
        await revokeSessions(portal.id);
      }
    } else if (body.isActive === true) {
      const portal = await prisma.user.findUnique({ where: { studentId: existing.id }, select: { id: true } });
      if (portal) {
        await prisma.user.update({ where: { id: portal.id }, data: { status: 'ACTIVE' } });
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

schoolRouter.get(
  '/teachers',
  can.academics,
  asyncHandler(async (req, res) => {
    const teachers = await prisma.user.findMany({
      where: { schoolId: req.tenantId!, role: 'TEACHER', status: { not: 'DISABLED' } },
      select: { id: true, name: true, subject: true, status: true },
      orderBy: { name: 'asc' },
      take: 500,
    });
    res.json({ teachers });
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

schoolRouter.get(
  '/attendance/summary',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const date = typeof req.query.date === 'string' ? req.query.date : todayIST();
    if (!isRealIsoDate(date)) throw new AppError(400, 'date must be YYYY-MM-DD', 'VALIDATION_ERROR');
    const [classes, records] = await Promise.all([
      prisma.classSection.findMany({
        where: { schoolId },
        include: { classTeacher: { select: { name: true } }, _count: { select: { students: true } } },
        orderBy: { name: 'asc' },
        take: 500,
      }),
      prisma.attendanceRecord.groupBy({
        by: ['classId', 'status'],
        where: { schoolId, date },
        _count: { _all: true },
      }),
    ]);
    const counts = new Map<string, { present: number; absent: number }>();
    for (const r of records) {
      const cur = counts.get(r.classId) ?? { present: 0, absent: 0 };
      if (r.status === 'PRESENT') cur.present = r._count._all;
      else cur.absent = r._count._all;
      counts.set(r.classId, cur);
    }
    res.json({
      date,
      summary: classes.map((c) => {
        const st = counts.get(c.id);
        return {
          classId: c.id,
          cls: c.name,
          classTeacher: c.classTeacher?.name ?? '-',
          total: c._count.students,
          present: st ? st.present : null,
          absent: st ? st.absent : null,
          marked: Boolean(st),
        };
      }),
    });
  })
);

// ================================================================ Attendance
schoolRouter.get(
  '/attendance/overview',
  can.academics,
  asyncHandler(async (req, res) => {
    const date = parseValidatedDate(req.query.date, true);
    res.json(await getSchoolAttendanceOverview(req.tenantId!, date));
  })
);

schoolRouter.get(
  '/attendance/overview.csv',
  can.academics,
  asyncHandler(async (req, res) => {
    const date = parseValidatedDate(req.query.date, true);
    const { classes } = await getSchoolAttendanceOverview(req.tenantId!, date);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-overview-${date}.csv"`);
    res.write('Class,Class Teacher,Students,Present,Absent,Late,Leave,Attendance %,Status,Marked By,Marked At\n');
    for (const c of classes) {
      const statusLabel = c.markedStatus === 'MARKED' ? 'Marked' : c.markedStatus === 'PARTIAL' ? 'Partial' : 'Not marked yet';
      res.write(
        [
          c.name,
          c.classTeacher?.name ?? '-',
          c.studentCount,
          c.present,
          c.absent,
          c.late,
          c.leave,
          `${c.percent}%`,
          statusLabel,
          c.markedBy ?? '-',
          c.markedAt ?? '-',
        ]
          .map(csvCell)
          .join(',') + '\n'
      );
    }
    res.end();
  })
);

schoolRouter.get(
  '/attendance/absentees',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const date = parseValidatedDate(req.query.date, true);
    const classId = typeof req.query.classId === 'string' && req.query.classId.trim() ? req.query.classId.trim() : undefined;
    if (classId) {
      const owned = await prismaRead.classSection.findFirst({ where: { id: classId, schoolId }, select: { id: true } });
      if (!owned) throw new AppError(404, 'Class section not found', 'NOT_FOUND');
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    const { page, limit, skip } = parsePagination(req.query, 50, 200);

    const where: Prisma.AttendanceRecordWhereInput = {
      schoolId,
      date,
      status: 'ABSENT',
      ...(classId ? { classId } : {}),
      ...(q
        ? {
            student: {
              OR: [{ name: { contains: q, mode: 'insensitive' } }, { admNo: { contains: q, mode: 'insensitive' } }],
            },
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prismaRead.attendanceRecord.count({ where }),
      prismaRead.attendanceRecord.findMany({
        where,
        include: {
          cls: { select: { id: true, name: true } },
          student: { select: { id: true, admNo: true, name: true, roll: true, guardianName: true, guardianPhone: true } },
        },
        orderBy: [{ cls: { name: 'asc' } }, { student: { roll: 'asc' } }, { id: 'asc' }],
        take: limit,
        skip,
      }),
    ]);

    const notesMap = await getApprovedLeaveNotesMap(
      schoolId,
      records.map((r) => r.student.id),
      date
    );

    res.json({
      date,
      absentees: records.map((r) => ({
        studentId: r.student.id,
        admNo: r.student.admNo,
        name: r.student.name,
        roll: r.student.roll,
        classId: r.cls.id,
        className: r.cls.name,
        guardianName: r.student.guardianName,
        guardianPhone: r.student.guardianPhone,
        status: r.status,
        note: notesMap.get(r.student.id) ?? null,
      })),
      pagination: buildPageMeta(total, page, limit),
    });
  })
);

schoolRouter.get(
  '/attendance/absentees.csv',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const date = parseValidatedDate(req.query.date, true);
    const classId = typeof req.query.classId === 'string' && req.query.classId.trim() ? req.query.classId.trim() : undefined;
    if (classId) {
      const owned = await prismaRead.classSection.findFirst({ where: { id: classId, schoolId }, select: { id: true } });
      if (!owned) throw new AppError(404, 'Class section not found', 'NOT_FOUND');
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="absentees-${date}.csv"`);
    res.write('Class,Roll No,Adm No,Student Name,Guardian Name,Guardian Phone,Status\n');
    let cursor: string | undefined;
    for (;;) {
      const batch = await prismaRead.attendanceRecord.findMany({
        where: { schoolId, date, status: 'ABSENT', ...(classId ? { classId } : {}) },
        include: {
          cls: { select: { name: true } },
          student: { select: { admNo: true, name: true, roll: true, guardianName: true, guardianPhone: true } },
        },
        orderBy: { id: 'asc' },
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (!batch.length) break;
      res.write(
        batch
          .map((r) =>
            [r.cls.name, r.student.roll, r.student.admNo, r.student.name, r.student.guardianName, r.student.guardianPhone, r.status]
              .map(csvCell)
              .join(',')
          )
          .join('\n') + '\n'
      );
      cursor = batch[batch.length - 1].id;
    }
    res.end();
  })
);

schoolRouter.get(
  '/attendance/class/:classId',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    const date = parseValidatedDate(req.query.date, true);

    const cls = await prismaRead.classSection.findFirst({
      where: { id: classId, schoolId },
      include: { classTeacher: { select: { id: true, name: true } } },
    });
    if (!cls) throw new AppError(404, 'Class section not found', 'NOT_FOUND');

    const [students, records] = await Promise.all([
      prismaRead.student.findMany({
        where: { schoolId, classId, isActive: true },
        select: { id: true, admNo: true, name: true, roll: true, guardianName: true, guardianPhone: true },
        orderBy: [{ roll: 'asc' }, { name: 'asc' }],
        take: 500,
      }),
      prismaRead.attendanceRecord.findMany({
        where: { schoolId, classId, date },
        include: { markedBy: { select: { name: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 500,
      }),
    ]);

    const recMap = new Map(records.map((r) => [r.studentId, r]));
    const notesMap = await getApprovedLeaveNotesMap(
      schoolId,
      students.map((s) => s.id),
      date
    );

    let present = 0;
    let absent = 0;
    const rows = students.map((s) => {
      const rec = recMap.get(s.id);
      const status = rec?.status ?? 'NOT_MARKED';
      if (status === 'PRESENT') present += 1;
      else if (status === 'ABSENT') absent += 1;
      return {
        studentId: s.id,
        admNo: s.admNo,
        name: s.name,
        roll: s.roll,
        guardianName: s.guardianName,
        guardianPhone: s.guardianPhone,
        status,
        note: notesMap.get(s.id) ?? null,
      };
    });

    const rank: Record<string, number> = { ABSENT: 0, NOT_MARKED: 1, PRESENT: 2 };
    rows.sort((a, b) => (rank[a.status] - rank[b.status]) || (a.roll - b.roll));

    const markedCount = present + absent;
    const latestRec = records[0];
    res.json({
      date,
      classSummary: {
        classId: cls.id,
        name: cls.name,
        classTeacher: cls.classTeacher ? { id: cls.classTeacher.id, name: cls.classTeacher.name } : null,
        studentCount: students.length,
        present,
        absent,
        late: 0,
        leave: 0,
        notMarkedStudents: Math.max(0, students.length - markedCount),
        percent: markedCount > 0 ? Math.round((present / markedCount) * 100) : 0,
        markedStatus: markedCount === 0 ? 'NOT_MARKED' : markedCount < students.length ? 'PARTIAL' : 'MARKED',
        markedBy: latestRec?.markedBy?.name ?? null,
        markedAt: latestRec?.updatedAt ? latestRec.updatedAt.toISOString() : null,
      },
      students: rows,
    });
  })
);

schoolRouter.get(
  '/attendance/trend',
  can.academics,
  asyncHandler(async (req, res) => {
    const { from, to } = parseDateRange(req.query.from, req.query.to, 7, 31);
    res.json(await getSchoolAttendanceTrend(req.tenantId!, from, to));
  })
);

schoolRouter.get(
  '/attendance/month',
  can.academics,
  asyncHandler(async (req, res) => {
    res.json(await getSchoolAttendanceMonth(req.tenantId!, req.query.month));
  })
);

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
    await audit(req, 'UPDATE_ATTENDANCE', 'ClassSection', cls.id, { date: body.date, count: entries.length });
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
    const month = typeof req.query.month === 'string' && req.query.month.trim() ? req.query.month.trim() : undefined;
    const classId = typeof req.query.classId === 'string' && req.query.classId.trim() ? req.query.classId.trim() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    const where: Prisma.FeeInvoiceWhereInput = {
      schoolId,
      ...(status ? { status } : {}),
      ...(month ? { month } : {}),
      ...(classId || q
        ? {
            student: {
              ...(classId ? { classId } : {}),
              ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { admNo: { contains: q, mode: 'insensitive' } }] } : {}),
            },
          }
        : {}),
    };
    const [total, fees, paidAgg, dueAgg, overdueCount] = await Promise.all([
      prisma.feeInvoice.count({ where }),
      prisma.feeInvoice.findMany({
        where,
        include: { student: { select: { id: true, name: true, admNo: true, cls: { select: { name: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip,
      }),
      prisma.feeInvoice.aggregate({ where: { schoolId }, _sum: { paid: true } }),
      prisma.feeInvoice.aggregate({ where: { schoolId, status: { not: 'PAID' } }, _sum: { total: true, paid: true } }),
      prisma.feeInvoice.count({ where: { schoolId, status: 'OVERDUE' } }),
    ]);
    res.json({
      fees,
      totals: {
        collected: paidAgg._sum.paid ?? 0,
        pending: Math.max(0, (dueAgg._sum.total ?? 0) - (dueAgg._sum.paid ?? 0)),
        overdueCount,
      },
      pagination: buildPageMeta(total, page, limit),
    });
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

// ================================================================ Assignments (Principal + Clerk)
schoolRouter.get(
  '/assignments',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const classId = typeof req.query.classId === 'string' && req.query.classId ? req.query.classId : undefined;
    const where: Prisma.AssignmentWhereInput = { schoolId, ...(classId ? { classId } : {}) };
    const [total, assignments] = await Promise.all([
      prisma.assignment.count({ where }),
      prisma.assignment.findMany({
        where,
        include: {
          cls: { select: { id: true, name: true, _count: { select: { students: true } } } },
          teacher: { select: { id: true, name: true } },
          _count: { select: { submissions: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
      }),
    ]);
    res.json({ assignments, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.post(
  '/assignments',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const b = parseStrictBody(
      z.object({ classId: id, title: z.string().trim().min(2).max(200), subject: z.string().trim().min(2).max(60), dueDate: isoDate, teacherId: id.optional() }),
      req.body
    );
    const cls = await prisma.classSection.findFirst({ where: { id: b.classId, schoolId }, select: { id: true } });
    if (!cls) throw new AppError(404, 'Class section not found', 'NOT_FOUND');
    let resolvedTeacherId = b.teacherId;
    if (resolvedTeacherId) {
      await assertStaffInTenant(schoolId, [resolvedTeacherId]);
    } else {
      const alloc = await prisma.subjectAllocation.findFirst({ where: { schoolId, classId: cls.id, subject: b.subject }, select: { teacherId: true } });
      resolvedTeacherId = alloc?.teacherId ?? req.auth!.sub;
    }
    const assignment = await prisma.assignment.create({
      data: { schoolId, classId: cls.id, teacherId: resolvedTeacherId, title: b.title, subject: b.subject, dueDate: b.dueDate },
      include: { cls: { select: { id: true, name: true, _count: { select: { students: true } } } }, teacher: { select: { id: true, name: true } }, _count: { select: { submissions: true } } },
    });
    res.status(201).json({ assignment });
  })
);

schoolRouter.get(
  '/assignments/:id/submissions',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const assignment = await prisma.assignment.findFirst({
      where: { id: String(req.params.id), schoolId },
      include: { cls: { select: { id: true, name: true } }, submissions: { select: { studentId: true, submittedAt: true } } },
    });
    if (!assignment) throw new AppError(404, 'Assignment not found', 'NOT_FOUND');
    const students = await prisma.student.findMany({
      where: { schoolId, classId: assignment.classId, isActive: true },
      select: { id: true, roll: true, name: true },
      orderBy: { roll: 'asc' },
      take: 300,
    });
    const doneMap = new Map(assignment.submissions.map((s) => [s.studentId, s.submittedAt]));
    res.json({
      assignment: { id: assignment.id, title: assignment.title, subject: assignment.subject, cls: assignment.cls.name },
      students: students.map((s) => ({ ...s, submitted: doneMap.has(s.id), submittedAt: doneMap.get(s.id) ?? null })),
    });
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

schoolRouter.delete(
  '/events/:id',
  can.comms,
  asyncHandler(async (req, res) => {
    const r = await prisma.event.deleteMany({ where: { id: String(req.params.id), schoolId: req.tenantId! } });
    if (!r.count) throw new AppError(404, 'Event not found', 'NOT_FOUND');
    res.status(204).send();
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

schoolRouter.delete(
  '/routes/:id',
  can.academics,
  asyncHandler(async (req, res) => {
    const r = await prisma.transportRoute.deleteMany({ where: { id: String(req.params.id), schoolId: req.tenantId! } });
    if (!r.count) throw new AppError(404, 'Route not found', 'NOT_FOUND');
    res.status(204).send();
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

// ================================================================ Heavy Reports (read replica + streamed CSV)

schoolRouter.get(
  '/reports/fees',
  can.fees,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const status = ['PAID', 'PARTIAL', 'DUE', 'OVERDUE'].includes(String(req.query.status)) ? (String(req.query.status) as 'PAID') : undefined;
    const classId = typeof req.query.classId === 'string' && req.query.classId ? req.query.classId : undefined;
    const where: Prisma.FeeInvoiceWhereInput = { schoolId, ...(status ? { status } : {}), ...(classId ? { student: { classId } } : {}) };

    if (req.query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="fee-report.csv"');
      res.write('Adm No,Student,Class,Month,Total,Paid,Balance,Status,Due Date\n');
      let cursor: string | undefined;
      for (;;) {
        const batch = await prismaRead.feeInvoice.findMany({
          where,
          include: { student: { select: { admNo: true, name: true, cls: { select: { name: true } } } } },
          orderBy: { id: 'asc' },
          take: 500,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        if (!batch.length) break;
        const lines = batch
          .map((f) =>
            [f.student.admNo, f.student.name, f.student.cls.name, f.month, f.total, f.paid, Math.max(0, f.total - f.paid), f.status, f.dueDate]
              .map(csvCell)
              .join(',')
          )
          .join('\n');
        res.write(lines + '\n');
        cursor = batch[batch.length - 1].id;
      }
      return res.end();
    }

    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const [total, rows] = await Promise.all([
      prismaRead.feeInvoice.count({ where }),
      prismaRead.feeInvoice.findMany({
        where,
        include: { student: { select: { admNo: true, name: true, cls: { select: { name: true } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip,
      }),
    ]);
    res.json({ rows, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.get(
  '/reports/defaulters',
  can.fees,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = typeof req.query.classId === 'string' && req.query.classId ? req.query.classId : undefined;
    const where: Prisma.FeeInvoiceWhereInput = { schoolId, status: { in: ['DUE', 'PARTIAL', 'OVERDUE'] }, ...(classId ? { student: { classId } } : {}) };

    if (req.query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="fee-defaulters.csv"');
      res.write('Adm No,Student,Class,Month,Pending,Status,Due Date\n');
      let cursor: string | undefined;
      for (;;) {
        const batch = await prismaRead.feeInvoice.findMany({
          where,
          include: { student: { select: { admNo: true, name: true, cls: { select: { name: true } } } } },
          orderBy: { id: 'asc' },
          take: 500,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        if (!batch.length) break;
        res.write(
          batch
            .map((f) => [f.student.admNo, f.student.name, f.student.cls.name, f.month, Math.max(0, f.total - f.paid), f.status, f.dueDate].map(csvCell).join(','))
            .join('\n') + '\n'
        );
        cursor = batch[batch.length - 1].id;
      }
      return res.end();
    }

    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const [total, rows] = await Promise.all([
      prismaRead.feeInvoice.count({ where }),
      prismaRead.feeInvoice.findMany({
        where,
        include: { student: { select: { admNo: true, name: true, guardianPhone: true, cls: { select: { name: true } } } } },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        take: limit,
        skip,
      }),
    ]);
    res.json({ rows, pagination: buildPageMeta(total, page, limit) });
  })
);

schoolRouter.get(
  '/reports/attendance',
  can.academics,
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const date = typeof req.query.date === 'string' && req.query.date ? req.query.date : todayIST();
    if (!isRealIsoDate(date)) throw new AppError(400, 'date must be YYYY-MM-DD', 'VALIDATION_ERROR');
    const classId = typeof req.query.classId === 'string' && req.query.classId ? req.query.classId : undefined;
    const classes = await prismaRead.classSection.findMany({
      where: { schoolId, ...(classId ? { id: classId } : {}) },
      include: { _count: { select: { students: true } } },
      orderBy: { name: 'asc' },
      take: 500,
    });
    const grouped = await prismaRead.attendanceRecord.groupBy({
      by: ['classId', 'status'],
      where: { schoolId, date, ...(classId ? { classId } : {}) },
      _count: { _all: true },
    });
    const map = new Map<string, { present: number; absent: number }>();
    for (const g of grouped) {
      const cur = map.get(g.classId) ?? { present: 0, absent: 0 };
      if (g.status === 'PRESENT') cur.present = g._count._all;
      else cur.absent = g._count._all;
      map.set(g.classId, cur);
    }
    const rows = classes.map((c) => {
      const m = map.get(c.id) ?? { present: 0, absent: 0 };
      const totalMarked = m.present + m.absent;
      return {
        classId: c.id,
        className: c.name,
        students: c._count.students,
        present: m.present,
        absent: m.absent,
        pct: totalMarked ? Math.round((m.present / totalMarked) * 100) : 0,
      };
    });

    if (req.query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.csv"');
      res.write('Class,Total Students,Present,Absent,Attendance %\n');
      for (const r of rows) {
        res.write([r.className, r.students, r.present, r.absent, `${r.pct}%`].map(csvCell).join(',') + '\n');
      }
      return res.end();
    }
    res.json({ date, rows });
  })
);
