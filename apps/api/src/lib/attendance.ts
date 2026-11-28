import { prisma, prismaRead } from './prisma.js';
import { AppError } from './errors.js';
import { isRealIsoDate, todayIST } from './dates.js';

export type MarkedStatus = 'MARKED' | 'PARTIAL' | 'NOT_MARKED';

export interface ClassAttendanceOverviewRow {
  classId: string;
  name: string;
  classTeacher: { id: string; name: string } | null;
  studentCount: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  notMarkedStudents: number;
  percent: number;
  markedStatus: MarkedStatus;
  markedBy: string | null;
  markedAt: string | null;
}

export interface SchoolAttendanceSummary {
  totalStudents: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  notMarkedStudents: number;
  attendancePercent: number;
  classesTotal: number;
  classesMarked: number;
  classesPartial: number;
  classesNotMarked: number;
  classesPending: number;
}

export function parseValidatedDate(raw: unknown, allowEmptyDefault = true): string {
  if ((raw === undefined || raw === null || raw === '') && allowEmptyDefault) {
    return todayIST();
  }
  if (typeof raw !== 'string' || !isRealIsoDate(raw)) {
    throw new AppError(400, 'Date must be a valid YYYY-MM-DD calendar date', 'VALIDATION_ERROR');
  }
  if (raw > todayIST()) {
    throw new AppError(400, 'Future attendance dates are not allowed', 'FUTURE_DATE');
  }
  return raw;
}

export function parseDateRange(rawFrom: unknown, rawTo: unknown, defaultDays = 7, maxDays = 31): { from: string; to: string } {
  const today = todayIST();
  const to = parseValidatedDate(rawTo, true);
  let from: string;
  if (rawFrom === undefined || rawFrom === null || rawFrom === '') {
    const end = new Date(`${to}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() - (defaultDays - 1));
    from = end.toISOString().slice(0, 10);
  } else {
    from = parseValidatedDate(rawFrom, false);
  }
  if (from > to) {
    throw new AppError(400, 'Start date must be on or before end date', 'VALIDATION_ERROR');
  }
  const diffDays = Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86_400_000) + 1;
  if (diffDays > maxDays) {
    throw new AppError(400, `Date range cannot exceed ${maxDays} days`, 'RANGE_TOO_LARGE');
  }
  if (to > today) {
    throw new AppError(400, 'Future attendance dates are not allowed', 'FUTURE_DATE');
  }
  return { from, to };
}

interface SqlClassAggRow {
  classId: string;
  name: string;
  classTeacherId: string | null;
  classTeacherName: string | null;
  studentCount: number;
  present: number;
  absent: number;
  markedCount: number;
  markedAt: Date | null;
  markedBy: string | null;
}

export async function getSchoolAttendanceOverview(
  schoolId: string,
  date: string
): Promise<{ date: string; summary: SchoolAttendanceSummary; classes: ClassAttendanceOverviewRow[] }> {
  const rows = await prismaRead.$queryRaw<SqlClassAggRow[]>`
    SELECT
      c."id" AS "classId",
      c."name" AS "name",
      ct."id" AS "classTeacherId",
      ct."name" AS "classTeacherName",
      COALESCE(sc."cnt", 0)::int AS "studentCount",
      COUNT(a."id") FILTER (WHERE a."status" = 'PRESENT')::int AS "present",
      COUNT(a."id") FILTER (WHERE a."status" = 'ABSENT')::int AS "absent",
      COUNT(a."id")::int AS "markedCount",
      MAX(a."updatedAt") AS "markedAt",
      (ARRAY_AGG(mk."name" ORDER BY a."updatedAt" DESC) FILTER (WHERE mk."name" IS NOT NULL))[1] AS "markedBy"
    FROM "ClassSection" c
    LEFT JOIN "User" ct ON ct."id" = c."classTeacherId"
    LEFT JOIN (
      SELECT "classId", COUNT(*)::int AS "cnt"
      FROM "Student"
      WHERE "schoolId" = ${schoolId} AND "isActive" = true
      GROUP BY "classId"
    ) sc ON sc."classId" = c."id"
    LEFT JOIN "AttendanceRecord" a
      ON a."classId" = c."id" AND a."schoolId" = ${schoolId} AND a."date" = ${date}
    LEFT JOIN "User" mk ON mk."id" = a."markedById"
    WHERE c."schoolId" = ${schoolId}
    GROUP BY c."id", c."name", ct."id", ct."name", sc."cnt"
    ORDER BY c."name" ASC
  `;

  rows.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

  const classes: ClassAttendanceOverviewRow[] = rows.map((r) => {
    const markedStatus: MarkedStatus =
      r.markedCount === 0 ? 'NOT_MARKED' : r.markedCount < r.studentCount ? 'PARTIAL' : 'MARKED';
    const percent = r.markedCount > 0 ? Math.round((r.present / r.markedCount) * 100) : 0;
    return {
      classId: r.classId,
      name: r.name,
      classTeacher: r.classTeacherId && r.classTeacherName ? { id: r.classTeacherId, name: r.classTeacherName } : null,
      studentCount: r.studentCount,
      present: r.present,
      absent: r.absent,
      late: 0,
      leave: 0,
      notMarkedStudents: Math.max(0, r.studentCount - r.markedCount),
      percent,
      markedStatus,
      markedBy: r.markedBy || null,
      markedAt: r.markedAt ? new Date(r.markedAt).toISOString() : null,
    };
  });

  let totalStudents = 0;
  let present = 0;
  let absent = 0;
  let notMarkedStudents = 0;
  let classesMarked = 0;
  let classesPartial = 0;
  let classesNotMarked = 0;

  for (const c of classes) {
    totalStudents += c.studentCount;
    present += c.present;
    absent += c.absent;
    notMarkedStudents += c.notMarkedStudents;
    if (c.markedStatus === 'MARKED') classesMarked += 1;
    else if (c.markedStatus === 'PARTIAL') classesPartial += 1;
    else classesNotMarked += 1;
  }

  const totalMarked = present + absent;
  const summary: SchoolAttendanceSummary = {
    totalStudents,
    present,
    absent,
    late: 0,
    leave: 0,
    notMarkedStudents,
    attendancePercent: totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0,
    classesTotal: classes.length,
    classesMarked,
    classesPartial,
    classesNotMarked,
    classesPending: classes.length - classesMarked,
  };

  return { date, summary, classes };
}

export async function getSchoolAttendanceTrend(schoolId: string, from: string, to: string) {
  const [totalActiveStudents, dayRows] = await Promise.all([
    prismaRead.student.count({ where: { schoolId, isActive: true } }),
    prismaRead.$queryRaw<
      Array<{ date: string; present: number; absent: number; totalMarked: number; classesMarked: number }>
    >`
      SELECT
        a."date" AS "date",
        COUNT(a."id") FILTER (WHERE a."status" = 'PRESENT')::int AS "present",
        COUNT(a."id") FILTER (WHERE a."status" = 'ABSENT')::int AS "absent",
        COUNT(a."id")::int AS "totalMarked",
        COUNT(DISTINCT a."classId")::int AS "classesMarked"
      FROM "AttendanceRecord" a
      WHERE a."schoolId" = ${schoolId}
        AND a."date" >= ${from}
        AND a."date" <= ${to}
      GROUP BY a."date"
      ORDER BY a."date" ASC
    `,
  ]);

  const byDate = new Map(dayRows.map((d) => [d.date, d]));
  const days: Array<{
    date: string;
    present: number;
    absent: number;
    totalMarked: number;
    totalStudents: number;
    attendancePercent: number | null;
    classesMarked: number;
  }> = [];

  const cur = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cur <= end) {
    const iso = cur.toISOString().slice(0, 10);
    const hit = byDate.get(iso);
    days.push({
      date: iso,
      present: hit?.present ?? 0,
      absent: hit?.absent ?? 0,
      totalMarked: hit?.totalMarked ?? 0,
      totalStudents: totalActiveStudents,
      attendancePercent: hit && hit.totalMarked > 0 ? Math.round((hit.present / hit.totalMarked) * 100) : null,
      classesMarked: hit?.classesMarked ?? 0,
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  return { from, to, totalStudents: totalActiveStudents, days };
}

export async function getSchoolAttendanceMonth(schoolId: string, rawMonth?: unknown) {
  const today = todayIST();
  const month = typeof rawMonth === 'string' && rawMonth ? rawMonth : today.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new AppError(400, 'month must be YYYY-MM', 'VALIDATION_ERROR');
  }
  const [yr, mo] = month.split('-').map(Number);
  if (mo < 1 || mo > 12) {
    throw new AppError(400, 'Invalid calendar month', 'VALIDATION_ERROR');
  }
  if (month > today.slice(0, 7)) {
    throw new AppError(400, 'Future months are not allowed', 'FUTURE_DATE');
  }

  const from = `${month}-01`;
  const lastDay = new Date(Date.UTC(yr, mo, 0)).toISOString().slice(0, 10);
  const to = lastDay > today ? today : lastDay;

  const [classRows, cellRows] = await Promise.all([
    prismaRead.classSection.findMany({
      where: { schoolId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 500,
    }),
    prismaRead.$queryRaw<
      Array<{ classId: string; date: string; present: number; absent: number; totalMarked: number }>
    >`
      SELECT
        a."classId" AS "classId",
        a."date" AS "date",
        COUNT(a."id") FILTER (WHERE a."status" = 'PRESENT')::int AS "present",
        COUNT(a."id") FILTER (WHERE a."status" = 'ABSENT')::int AS "absent",
        COUNT(a."id")::int AS "totalMarked"
      FROM "AttendanceRecord" a
      WHERE a."schoolId" = ${schoolId}
        AND a."date" >= ${from}
        AND a."date" <= ${to}
      GROUP BY a."classId", a."date"
      ORDER BY a."date" ASC
    `,
  ]);

  classRows.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

  const days: string[] = [];
  const cur = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cur <= end) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  const cells: Record<string, Record<string, { present: number; absent: number; percent: number }>> = {};
  for (const r of cellRows) {
    cells[r.classId] ??= {};
    cells[r.classId][r.date] = {
      present: r.present,
      absent: r.absent,
      percent: r.totalMarked > 0 ? Math.round((r.present / r.totalMarked) * 100) : 0,
    };
  }

  return { month, from, to, days, classes: classRows, cells };
}

export async function getApprovedLeaveNotesMap(
  schoolId: string,
  studentIds: string[],
  date: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!studentIds.length) return map;
  const leaves = await prisma.leaveRequest.findMany({
    where: {
      schoolId,
      kind: 'STUDENT',
      status: 'APPROVED',
      studentId: { in: studentIds },
      fromDate: { lte: date },
      toDate: { gte: date },
    },
    select: { studentId: true, leaveType: true, reason: true },
  });
  for (const l of leaves) {
    if (!l.studentId) continue;
    const label = l.reason ? `Approved leave: ${l.reason}` : `Approved ${l.leaveType || 'leave'}`;
    map.set(l.studentId, label);
  }
  return map;
}
