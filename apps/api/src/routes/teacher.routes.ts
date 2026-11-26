import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { assertStudentsInTenant, parseStrictBody } from '../lib/validation.js';
import { assertTeacherClassAccess, blockIfPasswordChangeRequired, requireAuth, requireRole, requireTenant } from '../middleware/auth.js';
import { buildPageMeta, parsePagination } from '../lib/cache.js';
import { isRealIsoDate, todayIST } from '../lib/dates.js';

export const teacherRouter = Router();

teacherRouter.use(requireAuth, blockIfPasswordChangeRequired, requireTenant, requireRole('TEACHER'));

const isoDate = z.string().refine(isRealIsoDate, 'Use YYYY-MM-DD');
const id = z.string().min(1).max(40);

/** A teacher may only post homework / enter marks for a subject they are actually allocated to in that class. */
async function assertTeachesSubject(schoolId: string, teacherId: string, classId: string, subject: string) {
  const a = await prisma.subjectAllocation.findFirst({ where: { schoolId, classId, teacherId, subject }, select: { id: true } });
  if (!a) throw new AppError(403, `You are not the ${subject} teacher of this class`, 'SUBJECT_FORBIDDEN');
}

teacherRouter.get(
  '/classes',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const teacherId = req.auth!.sub;
    const [allocations, classTeacherClasses] = await Promise.all([
      prisma.subjectAllocation.findMany({ where: { schoolId, teacherId }, include: { cls: { include: { _count: { select: { students: true } } } } } }),
      prisma.classSection.findMany({ where: { schoolId, classTeacherId: teacherId }, include: { _count: { select: { students: true } } } }),
    ]);
    res.json({ allocations, classTeacherClasses });
  })
);

teacherRouter.get(
  '/classes/:classId/students',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    await assertTeacherClassAccess(schoolId, req.auth!.sub, classId);
    // Teachers see learning-relevant fields only: no guardian phone numbers, no fee data.
    const students = await prisma.student.findMany({
      where: { schoolId, classId },
      select: { id: true, admNo: true, name: true, roll: true, attendancePct: true },
      orderBy: { roll: 'asc' },
      take: 300,
    });
    res.json({ students });
  })
);

teacherRouter.get(
  '/timetable',
  asyncHandler(async (req, res) => {
    const slots = await prisma.timetableSlot.findMany({
      where: { schoolId: req.tenantId!, teacherId: req.auth!.sub },
      include: { cls: { select: { id: true, name: true } } },
      take: 100,
    });
    res.json({ slots });
  })
);

teacherRouter.get(
  '/classes/:classId/attendance',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    await assertTeacherClassAccess(schoolId, req.auth!.sub, classId);
    const date = typeof req.query.date === 'string' ? req.query.date : todayIST();
    if (!isRealIsoDate(date)) throw new AppError(400, 'date must be YYYY-MM-DD', 'VALIDATION_ERROR');
    const records = await prisma.attendanceRecord.findMany({ where: { schoolId, classId, date }, select: { studentId: true, status: true }, take: 300 });
    res.json({ date, records });
  })
);

teacherRouter.get(
  '/classes/:classId/attendance/history',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    await assertTeacherClassAccess(schoolId, req.auth!.sub, classId);
    const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 20));
    const records = await prisma.attendanceRecord.findMany({
      where: { schoolId, classId },
      include: { student: { select: { id: true, name: true, roll: true } } },
      orderBy: [{ date: 'desc' }],
      take: limit * 100,
    });
    const byDate = new Map<string, { date: string; presentCount: number; absentCount: number; totalCount: number; absentNames: string[]; marks: Record<string, string> }>();
    for (const r of records) {
      if (!byDate.has(r.date) && byDate.size >= limit) continue;
      const day = byDate.get(r.date) ?? { date: r.date, presentCount: 0, absentCount: 0, totalCount: 0, absentNames: [], marks: {} };
      day.totalCount += 1;
      if (r.status === 'PRESENT') day.presentCount += 1;
      else {
        day.absentCount += 1;
        day.absentNames.push(r.student.name);
      }
      day.marks[r.studentId] = r.status;
      byDate.set(r.date, day);
    }
    res.json({
      history: [...byDate.values()].map((d) => ({
        ...d,
        pct: d.totalCount ? Math.round((d.presentCount / d.totalCount) * 100) : 0,
      })),
    });
  })
);

teacherRouter.put(
  '/classes/:classId/attendance',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    await assertTeacherClassAccess(schoolId, req.auth!.sub, classId);
    const body = parseStrictBody(z.object({ date: isoDate, marks: z.record(z.enum(['PRESENT', 'ABSENT'])) }), req.body);
    if (body.date > todayIST()) throw new AppError(400, 'Attendance cannot be marked for a future date', 'FUTURE_DATE');
    const entries = Object.entries(body.marks);
    if (entries.length > 300) throw new AppError(400, 'Too many students in one request', 'VALIDATION_ERROR');
    await assertStudentsInTenant(schoolId, Object.keys(body.marks), classId);
    await prisma.$transaction(
      entries.map(([studentId, status]) =>
        prisma.attendanceRecord.upsert({
          where: { schoolId_studentId_date: { schoolId, studentId, date: body.date } },
          create: { schoolId, classId, studentId, date: body.date, status, markedById: req.auth!.sub },
          update: { status, markedById: req.auth!.sub },
        })
      )
    );
    res.json({ ok: true, count: entries.length });
  })
);

// ---- Marks: one row per (exam, student, subject) so two teachers can never overwrite each other's subject.
teacherRouter.get(
  '/classes/:classId/marks',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    await assertTeacherClassAccess(schoolId, req.auth!.sub, classId);
    const examName = String(req.query.exam || '');
    const subject = String(req.query.subject || '');
    if (!examName || !subject) throw new AppError(400, 'exam and subject are required', 'VALIDATION_ERROR');
    const school = await prisma.school.findUniqueOrThrow({ where: { id: schoolId }, select: { academicYear: true } });
    const marks = await prisma.examMark.findMany({
      where: { schoolId, academicYear: school.academicYear, examName, subject, student: { classId } },
      select: { studentId: true, score: true, maxScore: true },
      take: 300,
    });
    res.json({ marks });
  })
);

teacherRouter.put(
  '/classes/:classId/marks',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const classId = String(req.params.classId);
    const teacherId = req.auth!.sub;
    const b = parseStrictBody(
      z.object({
        examName: z.string().trim().min(2).max(60),
        subject: z.string().trim().min(1).max(60),
        maxScore: z.number().int().min(1).max(1000).default(100),
        scores: z.record(z.number().int().min(0).max(1000)),
      }),
      req.body
    );
    await assertTeachesSubject(schoolId, teacherId, classId, b.subject);
    const entries = Object.entries(b.scores);
    if (!entries.length || entries.length > 300) throw new AppError(400, 'Provide between 1 and 300 scores', 'VALIDATION_ERROR');
    if (entries.some(([, sc]) => sc > b.maxScore)) throw new AppError(400, 'A score is higher than the maximum marks', 'VALIDATION_ERROR');
    await assertStudentsInTenant(schoolId, entries.map(([s]) => s), classId);
    const school = await prisma.school.findUniqueOrThrow({ where: { id: schoolId }, select: { academicYear: true } });

    await prisma.$transaction(
      entries.map(([studentId, score]) =>
        prisma.examMark.upsert({
          where: { schoolId_academicYear_examName_studentId_subject: { schoolId, academicYear: school.academicYear, examName: b.examName, studentId, subject: b.subject } },
          create: { schoolId, academicYear: school.academicYear, examName: b.examName, studentId, subject: b.subject, score, maxScore: b.maxScore, enteredById: teacherId },
          update: { score, maxScore: b.maxScore, enteredById: teacherId },
        })
      )
    );
    res.json({ ok: true, count: entries.length });
  })
);

teacherRouter.get(
  '/homework',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const where = { schoolId: req.tenantId!, teacherId: req.auth!.sub };
    const [total, assignments] = await Promise.all([
      prisma.assignment.count({ where }),
      prisma.assignment.findMany({ where, include: { cls: { select: { name: true } }, _count: { select: { submissions: true } } }, orderBy: { createdAt: 'desc' }, take: limit, skip }),
    ]);
    res.json({ assignments, pagination: buildPageMeta(total, page, limit) });
  })
);

teacherRouter.post(
  '/homework',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const b = parseStrictBody(z.object({ classId: id, title: z.string().trim().min(2).max(200), subject: z.string().trim().min(2).max(60), dueDate: isoDate }), req.body);
    await assertTeachesSubject(schoolId, req.auth!.sub, b.classId, b.subject);
    const assignment = await prisma.assignment.create({ data: { schoolId, classId: b.classId, teacherId: req.auth!.sub, title: b.title, subject: b.subject, dueDate: b.dueDate } });
    res.status(201).json({ assignment });
  })
);

teacherRouter.get(
  '/homework/:id/submissions',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const assignment = await prisma.assignment.findFirst({
      where: { id: String(req.params.id), schoolId, teacherId: req.auth!.sub },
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

teacherRouter.get(
  '/diary',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 30, 100);
    const where = { schoolId: req.tenantId!, teacherId: req.auth!.sub };
    const [total, diary] = await Promise.all([
      prisma.diaryEntry.count({ where }),
      prisma.diaryEntry.findMany({ where, include: { cls: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: limit, skip }),
    ]);
    res.json({ diary, pagination: buildPageMeta(total, page, limit) });
  })
);

teacherRouter.post(
  '/diary',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const b = parseStrictBody(
      z.object({ classId: id, subject: z.string().trim().min(2).max(60), toStudentId: id.nullable().optional(), toLabel: z.string().trim().min(2).max(120), text: z.string().trim().min(2).max(2000) }),
      req.body
    );
    await assertTeacherClassAccess(schoolId, req.auth!.sub, b.classId);
    if (b.toStudentId) await assertStudentsInTenant(schoolId, [b.toStudentId], b.classId);
    const entry = await prisma.diaryEntry.create({ data: { schoolId, classId: b.classId, teacherId: req.auth!.sub, subject: b.subject, toStudentId: b.toStudentId || null, toLabel: b.toLabel, text: b.text } });
    res.status(201).json({ entry });
  })
);

teacherRouter.get(
  '/leaves',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const ctIds = (await prisma.classSection.findMany({ where: { schoolId, classTeacherId: req.auth!.sub }, select: { id: true } })).map((c) => c.id);
    const [myLeaves, studentLeaves] = await Promise.all([
      prisma.leaveRequest.findMany({ where: { schoolId, kind: 'STAFF', userId: req.auth!.sub }, orderBy: { createdAt: 'desc' }, take: 100 }),
      ctIds.length
        ? prisma.leaveRequest.findMany({
            where: { schoolId, kind: 'STUDENT', student: { classId: { in: ctIds } } },
            include: { student: { select: { name: true, cls: { select: { name: true } } } } },
            orderBy: { createdAt: 'desc' },
            take: 200,
          })
        : Promise.resolve([]),
    ]);
    res.json({ myLeaves, studentLeaves });
  })
);

teacherRouter.post(
  '/leaves',
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(z.object({ leaveType: z.string().trim().min(2).max(40), fromDate: isoDate, toDate: isoDate, reason: z.string().trim().max(500).optional() }), req.body);
    if (b.toDate < b.fromDate) throw new AppError(400, 'toDate must not be before fromDate', 'VALIDATION_ERROR');
    const leave = await prisma.leaveRequest.create({ data: { schoolId: req.tenantId!, kind: 'STAFF', userId: req.auth!.sub, ...b } });
    res.status(201).json({ leave });
  })
);

teacherRouter.patch(
  '/leaves/student/:id',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { status } = parseStrictBody(z.object({ status: z.enum(['APPROVED', 'REJECTED']) }), req.body);
    const leave = await prisma.leaveRequest.findFirst({ where: { id: String(req.params.id), schoolId, kind: 'STUDENT' }, include: { student: { select: { classId: true } } } });
    if (!leave || !leave.student) throw new AppError(404, 'Student leave request not found', 'NOT_FOUND');
    const isCt = await prisma.classSection.findFirst({ where: { id: leave.student.classId, schoolId, classTeacherId: req.auth!.sub }, select: { id: true } });
    if (!isCt) throw new AppError(403, 'Only the assigned Class Teacher can decide student leaves', 'FORBIDDEN');
    const updated = await prisma.leaveRequest.update({ where: { id: leave.id }, data: { status } });
    res.json({ leave: updated });
  })
);

teacherRouter.get(
  '/notices',
  asyncHandler(async (req, res) => {
    const notices = await prisma.notice.findMany({ where: { schoolId: req.tenantId!, audience: { in: ['ALL', 'STAFF'] } }, orderBy: { createdAt: 'desc' }, take: 50 });
    res.json({ notices });
  })
);
