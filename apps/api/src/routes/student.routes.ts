import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { buildPageMeta, parsePagination } from '../lib/cache.js';
import { parseStrictBody } from '../lib/validation.js';
import { blockIfPasswordChangeRequired, issueTokenFor, requireAuth, requireRole, requireTenant } from '../middleware/auth.js';
import { isRealIsoDate } from '../lib/dates.js';
import { recordPayment } from '../lib/fees.js';
import { createGatewayOrder, requireGateway, verifyCheckoutSignature } from '../lib/razorpay.js';
import { env } from '../config/env.js';
import { normalizePhone } from '../lib/security.js';
import { recordAudit } from '../lib/audit.js';
import { resolveSchoolBranding } from '../lib/branding.js';

export const studentRouter = Router();

studentRouter.use(requireAuth, blockIfPasswordChangeRequired, requireTenant, requireRole('STUDENT_PARENT'));

const isoDate = z.string().refine(isRealIsoDate, 'Use YYYY-MM-DD');

function requireStudentId(req: import('express').Request): string {
  const sid = req.auth?.studentId;
  if (!sid) throw new AppError(403, 'Student profile not linked to session', 'STUDENT_MISSING');
  return sid;
}

async function currentStudent(req: import('express').Request) {
  const s = await prisma.student.findFirst({ where: { id: requireStudentId(req), schoolId: req.tenantId! }, select: { id: true, classId: true, guardianPhone: true } });
  if (!s) throw new AppError(404, 'Student record not found', 'NOT_FOUND');
  return s;
}

// ---------------------------------------------------------------- siblings
studentRouter.get(
  '/children',
  asyncHandler(async (req, res) => {
    const me = await currentStudent(req);
    const [children, schoolRow] = await Promise.all([
      prisma.student.findMany({
        where: { schoolId: req.tenantId!, guardianPhone: { endsWith: normalizePhone(me.guardianPhone) } },
        select: { id: true, name: true, admNo: true, roll: true, cls: { select: { name: true } } },
        take: 12,
      }),
      prisma.school.findUnique({ where: { id: req.tenantId! } }),
    ]);
    res.json({
      children,
      activeStudentId: me.id,
      ...(schoolRow ? { school: await resolveSchoolBranding(schoolRow) } : {}),
    });
  })
);

studentRouter.post(
  '/children/switch',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { studentId } = parseStrictBody(z.object({ studentId: z.string().min(1).max(40) }), req.body);
    const me = await currentStudent(req);
    const [sibling, schoolRow] = await Promise.all([
      prisma.student.findFirst({
        where: { id: studentId, schoolId, guardianPhone: { endsWith: normalizePhone(me.guardianPhone) } },
        include: { portalUser: true, cls: { select: { name: true } } },
      }),
      prisma.school.findUnique({ where: { id: schoolId } }),
    ]);
    // Only children registered under the SAME guardian phone in the SAME school are reachable.
    if (!sibling) throw new AppError(403, 'This child is not linked to your account', 'FORBIDDEN');
    const user =
      sibling.portalUser ??
      (await prisma.user.create({
        data: { schoolId, role: 'STUDENT_PARENT', name: sibling.guardianName, username: `parent.${sibling.admNo.toLowerCase()}`, phone: sibling.guardianPhone, passwordHash: '', studentId: sibling.id },
      }));
    if (user.status === 'DISABLED') throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
    res.json({
      token: issueTokenFor(user),
      student: { id: sibling.id, name: sibling.name, admNo: sibling.admNo, cls: sibling.cls.name, roll: sibling.roll },
      ...(schoolRow ? { school: await resolveSchoolBranding(schoolRow) } : {}),
    });
  })
);

// ---------------------------------------------------------------- home (never contains fee figures)
studentRouter.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    const student = await prisma.student.findFirst({
      where: { id: studentId, schoolId },
      select: {
        id: true, admNo: true, name: true, roll: true, classId: true, attendancePct: true, guardianName: true, guardianPhone: true,
        cls: { select: { id: true, name: true, classTeacher: { select: { name: true } } } },
        route: { select: { name: true, busNumber: true, driverName: true, driverPhone: true, pickupTime: true, dropTime: true, stops: true } },
      },
    });
    if (!student) throw new AppError(404, 'Student record not found', 'NOT_FOUND');

    const [totalHw, doneHw, notices, timetable] = await Promise.all([
      prisma.assignment.count({ where: { schoolId, classId: student.classId } }),
      prisma.assignmentSubmission.count({ where: { schoolId, studentId, assignment: { classId: student.classId } } }),
      prisma.notice.findMany({ where: { schoolId, audience: { in: ['ALL', 'PARENTS'] } }, orderBy: { createdAt: 'desc' }, take: 5 }),
      prisma.timetableSlot.findMany({ where: { schoolId, classId: student.classId }, include: { teacher: { select: { name: true } } }, take: 100 }),
    ]);
    res.json({ student, pendingHomeworkCount: Math.max(0, totalHw - doneHw), notices, timetable });
  })
);

studentRouter.get(
  '/attendance',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    const { page, limit, skip } = parsePagination(req.query, 90, 200);
    const [total, records] = await Promise.all([
      prisma.attendanceRecord.count({ where: { schoolId, studentId } }),
      prisma.attendanceRecord.findMany({ where: { schoolId, studentId }, select: { date: true, status: true }, orderBy: { date: 'desc' }, take: limit, skip }),
    ]);
    res.json({ records, pagination: buildPageMeta(total, page, limit) });
  })
);

// ---------------------------------------------------------------- fees (visible only on this explicit screen)
studentRouter.get(
  '/fees',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const [total, fees] = await Promise.all([
      prisma.feeInvoice.count({ where: { schoolId, studentId } }),
      prisma.feeInvoice.findMany({ where: { schoolId, studentId }, include: { payments: { select: { amount: true, mode: true, receiptNo: true, createdAt: true }, orderBy: { createdAt: 'asc' } } }, orderBy: { createdAt: 'desc' }, take: limit, skip }),
    ]);
    res.json({
      fees,
      pagination: buildPageMeta(total, page, limit),
      onlinePaymentsEnabled: env.razorpayEnabled,
      razorpayKeyId: env.razorpayEnabled ? env.RAZORPAY_KEY_ID : null,
    });
  })
);

/** Step 1: server decides the amount (remaining balance) and opens a gateway order. The client never sends an amount. */
studentRouter.post(
  '/fees/:id/order',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    requireGateway();
    parseStrictBody(z.object({}), req.body, true); // the client never chooses the amount: any field is rejected
    const fee = await prisma.feeInvoice.findFirst({ where: { id: String(req.params.id), schoolId, studentId } });
    if (!fee) throw new AppError(404, 'Fee invoice not found', 'NOT_FOUND');
    const due = fee.total - fee.paid;
    if (due <= 0) throw new AppError(409, 'Fee invoice is already paid', 'ALREADY_PAID');

    const order = await createGatewayOrder({ amountRupees: due, receipt: fee.id, notes: { schoolId, studentId, invoiceId: fee.id } });
    await prisma.feeOrder.create({ data: { schoolId, invoiceId: fee.id, studentId, amount: due, gatewayOrderId: order.id } });
    res.status(201).json({ orderId: order.id, amount: due, currency: 'INR', keyId: env.RAZORPAY_KEY_ID });
  })
);

/** Step 2: browser/app returns the signed checkout result. Money is recorded only if the HMAC signature is valid. */
studentRouter.post(
  '/fees/verify',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    requireGateway();
    const b = parseStrictBody(z.object({ orderId: z.string().min(5).max(80), paymentId: z.string().min(5).max(80), signature: z.string().min(10).max(200) }), req.body);
    if (!verifyCheckoutSignature(b.orderId, b.paymentId, b.signature)) throw new AppError(400, 'Payment signature verification failed', 'BAD_SIGNATURE');

    const order = await prisma.feeOrder.findFirst({ where: { gatewayOrderId: b.orderId, schoolId, studentId } });
    if (!order) throw new AppError(404, 'Payment order not found', 'NOT_FOUND');

    const out = await prisma.$transaction(async (tx) => {
      const r = await recordPayment(tx, { schoolId, invoiceId: order.invoiceId, amount: order.amount, mode: 'Online', gatewayOrderId: b.orderId, gatewayPaymentId: b.paymentId, allowOverpay: true });
      await tx.feeOrder.update({ where: { id: order.id }, data: { status: 'PAID' } });
      return r;
    });
    if (!out.duplicate) await recordAudit({ schoolId, actorId: req.auth!.sub, actorRole: 'STUDENT_PARENT', action: 'ONLINE_FEE_PAYMENT', entity: 'FeeInvoice', entityId: out.invoice.id, meta: { receiptNo: out.payment.receiptNo, amount: out.payment.amount } });
    res.json({ fee: out.invoice, receiptNo: out.payment.receiptNo });
  })
);

// ---------------------------------------------------------------- homework
studentRouter.get(
  '/homework',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    const me = await currentStudent(req);
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const where = { schoolId, classId: me.classId };
    const [total, assignments, submissions] = await Promise.all([
      prisma.assignment.count({ where }),
      prisma.assignment.findMany({ where, include: { teacher: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: limit, skip }),
      prisma.assignmentSubmission.findMany({ where: { schoolId, studentId }, select: { assignmentId: true } }),
    ]);
    const done = new Set(submissions.map((s) => s.assignmentId));
    res.json({ homework: assignments.map((a) => ({ ...a, submittedByMe: done.has(a.id) })), pagination: buildPageMeta(total, page, limit) });
  })
);

studentRouter.post(
  '/homework/:id/submit',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    const me = await currentStudent(req);
    const assignment = await prisma.assignment.findFirst({ where: { id: String(req.params.id), schoolId, classId: me.classId }, select: { id: true } });
    if (!assignment) throw new AppError(404, 'Assignment not found for your class', 'NOT_FOUND');
    const submission = await prisma.assignmentSubmission.upsert({
      where: { schoolId_assignmentId_studentId: { schoolId, assignmentId: assignment.id, studentId } },
      create: { schoolId, assignmentId: assignment.id, studentId },
      update: {},
    });
    res.status(201).json({ submission });
  })
);

// ---------------------------------------------------------------- results (from normalised marks)
studentRouter.get(
  '/results',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const marks = await prisma.examMark.findMany({ where: { schoolId, studentId: requireStudentId(req) }, orderBy: [{ academicYear: 'desc' }, { examName: 'asc' }, { subject: 'asc' }], take: 500 });
    const exams = new Map<string, { academicYear: string; examName: string; subjects: { subject: string; score: number; maxScore: number }[]; total: number; max: number }>();
    for (const m of marks) {
      const k = `${m.academicYear}|${m.examName}`;
      const e = exams.get(k) ?? { academicYear: m.academicYear, examName: m.examName, subjects: [], total: 0, max: 0 };
      e.subjects.push({ subject: m.subject, score: m.score, maxScore: m.maxScore });
      e.total += m.score;
      e.max += m.maxScore;
      exams.set(k, e);
    }
    res.json({ results: [...exams.values()].map((e) => ({ ...e, pct: e.max ? Math.round((e.total / e.max) * 100) : 0 })) });
  })
);

studentRouter.get(
  '/diary',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const studentId = requireStudentId(req);
    const me = await currentStudent(req);
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const where = { schoolId, classId: me.classId, OR: [{ toStudentId: null }, { toStudentId: studentId }] };
    const [total, diary] = await Promise.all([
      prisma.diaryEntry.count({ where }),
      prisma.diaryEntry.findMany({ where, include: { teacher: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: limit, skip }),
    ]);
    res.json({ diary, pagination: buildPageMeta(total, page, limit) });
  })
);

studentRouter.get(
  '/leaves',
  asyncHandler(async (req, res) => {
    const leaves = await prisma.leaveRequest.findMany({ where: { schoolId: req.tenantId!, kind: 'STUDENT', studentId: requireStudentId(req) }, orderBy: { createdAt: 'desc' }, take: 100 });
    res.json({ leaves });
  })
);

studentRouter.post(
  '/leaves',
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ fromDate: isoDate, toDate: isoDate, reason: z.string().trim().min(2).max(500) }), req.body);
    if (b.toDate < b.fromDate) throw new AppError(400, 'toDate must not be before fromDate', 'VALIDATION_ERROR');
    const studentId = requireStudentId(req);
    const open = await prisma.leaveRequest.count({ where: { schoolId: req.tenantId!, studentId, status: 'PENDING' } });
    if (open >= 5) throw new AppError(429, 'Too many pending leave requests', 'RATE_LIMITED');
    const leave = await prisma.leaveRequest.create({ data: { schoolId: req.tenantId!, kind: 'STUDENT', studentId, ...b } });
    res.status(201).json({ leave });
  })
);

studentRouter.get(
  '/library',
  asyncHandler(async (req, res) => {
    const issues = await prisma.libraryIssue.findMany({ where: { schoolId: req.tenantId!, studentId: requireStudentId(req) }, include: { book: { select: { title: true, author: true } } }, orderBy: { issuedDate: 'desc' }, take: 100 });
    res.json({ issues });
  })
);

studentRouter.get(
  '/events',
  asyncHandler(async (req, res) => {
    const events = await prisma.event.findMany({ where: { schoolId: req.tenantId! }, orderBy: { date: 'asc' }, take: 500 });
    res.json({ events });
  })
);

studentRouter.get(
  '/helpdesk',
  asyncHandler(async (req, res) => {
    const tickets = await prisma.helpDeskTicket.findMany({ where: { schoolId: req.tenantId!, studentId: requireStudentId(req) }, orderBy: { createdAt: 'desc' }, take: 100 });
    res.json({ tickets });
  })
);

studentRouter.post(
  '/helpdesk',
  asyncHandler(async (req, res) => {
    const { message } = parseStrictBody(z.object({ message: z.string().trim().min(3).max(1000) }), req.body);
    const studentId = requireStudentId(req);
    const open = await prisma.helpDeskTicket.count({ where: { schoolId: req.tenantId!, studentId, status: 'OPEN' } });
    if (open >= 10) throw new AppError(429, 'Too many open tickets', 'RATE_LIMITED');
    const ticket = await prisma.helpDeskTicket.create({ data: { schoolId: req.tenantId!, studentId, fromLabel: `${req.auth!.name} (Parent)`, subject: message.slice(0, 48), message } });
    res.status(201).json({ ticket });
  })
);

studentRouter.get(
  '/notices',
  asyncHandler(async (req, res) => {
    const notices = await prisma.notice.findMany({ where: { schoolId: req.tenantId!, audience: { in: ['ALL', 'PARENTS'] } }, orderBy: { createdAt: 'desc' }, take: 50 });
    res.json({ notices });
  })
);
