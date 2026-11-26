import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  allocation as seedAllocation,
  assignments as seedAssignments,
  calcGrade,
  classes as seedClasses,
  days,
  diaryEntries as seedDiary,
  events as seedEvents,
  examResultsSeed,
  fees as seedFees,
  helpdesk as seedHelpdesk,
  libraryCatalog as seedCatalog,
  libraryIssues as seedLibraryIssues,
  notices as seedNotices,
  periodTimes,
  routes as seedRoutes,
  staff as seedStaff,
  staffLeaves as seedStaffLeaves,
  studentLeaves as seedStudentLeaves,
  students as seedStudents,
  subjects,
  timetableFor,
} from '@school/shared';

const STORAGE_KEY = 'school_erp_state_v2';
export const TODAY = '2026-11-25';
export const TODAY_LABEL = '25 Nov 2026';

function buildInitialAttendance() {
  const byClass = {};
  seedAllocation.forEach((a, ci) => {
    if (ci % 4 === 3) return; // Leave every 4th class Pending initially
    const list = seedStudents.filter((s) => s.cls === a.cls);
    const map = {};
    list.forEach((s, idx) => {
      map[s.id] = idx === ci % list.length && ci % 2 === 0 ? 'Absent' : 'Present';
    });
    byClass[a.cls] = map;
  });
  return { [TODAY]: byClass };
}

function buildInitialTimetables() {
  const map = {};
  seedClasses.forEach((c) => {
    map[c] = timetableFor(c);
  });
  return map;
}

function buildInitialState() {
  return {
    students: seedStudents,
    staff: seedStaff,
    allocation: seedAllocation,
    timetables: buildInitialTimetables(),
    attendanceRecords: buildInitialAttendance(),
    fees: seedFees.map((f, i) => ({
      ...f,
      mode: f.status === 'Paid' ? 'UPI' : f.status === 'Partial' ? 'Cash' : '-',
      paidDate: f.status === 'Paid' ? '08 Nov 2026' : f.status === 'Partial' ? '12 Nov 2026' : '-',
      receiptNo: f.status === 'Paid' || f.status === 'Partial' ? `RCP-${2600 + i}` : '',
    })),
    examResults: examResultsSeed,
    assignments: seedAssignments.map((a) => ({ ...a, submittedBy: [] })),
    notices: seedNotices,
    events: seedEvents,
    studentLeaves: seedStudentLeaves,
    staffLeaves: seedStaffLeaves,
    routes: seedRoutes,
    libraryCatalog: seedCatalog,
    libraryIssues: seedLibraryIssues,
    helpdesk: seedHelpdesk,
    diary: seedDiary,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw);
    return { ...buildInitialState(), ...parsed };
  } catch {
    return buildInitialState();
  }
}

const ErpContext = createContext(null);

/**
 * Provides centralized, persistent ERP state and domain actions across all portals.
 * Structured to map cleanly onto future REST/GraphQL backend endpoints.
 */
export function ErpProvider({ children }) {
  const [state, setState] = useState(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in constrained environments
    }
  }, [state]);

  const value = useMemo(() => {
    const classes = state.allocation.map((a) => a.cls);
    const teachers = state.staff.filter((s) => s.role === 'Teacher');
    const studentsOf = (cls) => state.students.filter((s) => s.cls === cls);
    const teacherName = (id) => state.staff.find((t) => t.id === Number(id))?.name || '-';
    const teacherClasses = (tid) =>
      state.allocation.flatMap((a) =>
        a.subjects.filter((x) => x.teacherId === Number(tid)).map((x) => ({ cls: a.cls, subject: x.subject }))
      );
    const classTeacherOf = (tid) =>
      state.allocation.filter((a) => a.classTeacherId === Number(tid)).map((a) => a.cls);

    const getTimetable = (cls) => {
      if (state.timetables[cls]) return state.timetables[cls];
      const alloc = state.allocation.find((a) => a.cls === cls);
      return days.map((d, di) => ({
        day: d,
        periods: periodTimes.map((t, pi) => {
          const subject = subjects[(di + pi) % subjects.length];
          const subAlloc = alloc?.subjects.find((x) => x.subject === subject);
          return { time: t, subject, teacher: teacherName(subAlloc?.teacherId) };
        }),
      }));
    };

    const getTeacherTimetable = (tid) => {
      const mine = teacherClasses(tid);
      return days.map((d, di) => ({
        day: d,
        periods: periodTimes.map((t, pi) => {
          for (const m of mine) {
            const tt = getTimetable(m.cls);
            const p = tt[di]?.periods[pi];
            if (p && p.subject === m.subject) {
              return { time: t, subject: m.subject, cls: m.cls };
            }
          }
          return { time: t, subject: 'Free', cls: '' };
        }),
      }));
    };

    const actions = {
      resetDemoData: () => {
        setState(buildInitialState());
        try {
          localStorage.removeItem('teacherId');
          localStorage.removeItem('studentId');
        } catch {}
      },

      // -------- Students --------
      addStudent: (f) =>
        setState((s) => {
          const id = Date.now();
          const classStudents = s.students.filter((st) => st.cls === f.cls);
          const nextRoll = classStudents.reduce((m, st) => Math.max(m, st.roll), 0) + 1;
          const student = {
            id,
            admNo: `ADM${2401 + s.students.length}`,
            name: f.name.trim(),
            cls: f.cls,
            roll: Number(f.roll) || nextRoll,
            guardian: f.guardian?.trim() || '-',
            phone: f.phone?.trim() || '-',
            attendance: 100,
            routeId: Number(f.routeId) || 1,
          };
          const feeRow = {
            id,
            student: student.name,
            cls: student.cls,
            month: 'November 2026',
            total: 4500,
            paid: 0,
            status: 'Due',
            due: '30 Nov 2026',
            mode: '-',
            paidDate: '-',
            receiptNo: '',
          };
          const updatedResults = Object.fromEntries(
            Object.entries(s.examResults).map(([exam, arr]) => [
              exam,
              [
                ...arr,
                {
                  id,
                  student: student.name,
                  cls: student.cls,
                  marks: subjects.map(() => 0),
                  total: 0,
                  pct: 0,
                  grade: 'F',
                },
              ],
            ])
          );
          return {
            ...s,
            students: [student, ...s.students],
            fees: [feeRow, ...s.fees],
            examResults: updatedResults,
          };
        }),

      updateStudent: (id, patch) =>
        setState((s) => ({
          ...s,
          students: s.students.map((st) => (st.id === id ? { ...st, ...patch } : st)),
          fees: s.fees.map((f) =>
            f.id === id ? { ...f, student: patch.name || f.student, cls: patch.cls || f.cls } : f
          ),
          examResults: Object.fromEntries(
            Object.entries(s.examResults).map(([exam, arr]) => [
              exam,
              arr.map((r) => (r.id === id ? { ...r, student: patch.name || r.student, cls: patch.cls || r.cls } : r)),
            ])
          ),
        })),

      deleteStudent: (id) =>
        setState((s) => ({
          ...s,
          students: s.students.filter((st) => st.id !== id),
          fees: s.fees.filter((f) => f.id !== id),
          examResults: Object.fromEntries(
            Object.entries(s.examResults).map(([exam, arr]) => [exam, arr.filter((r) => r.id !== id)])
          ),
        })),

      // -------- Classes, Allocation & Timetable --------
      addClass: ({ name, teacherId }) =>
        setState((s) => {
          const clsName = name.trim();
          if (!clsName || s.allocation.some((a) => a.cls.toLowerCase() === clsName.toLowerCase())) return s;
          const tList = s.staff.filter((st) => st.role === 'Teacher');
          const allocEntry = {
            cls: clsName,
            classTeacherId: Number(teacherId),
            subjects: subjects.map((sub) => ({
              subject: sub,
              teacherId: (tList.find((t) => t.subject === sub) || tList[0])?.id || 1,
            })),
          };
          const tt = days.map((d, di) => ({
            day: d,
            periods: periodTimes.map((t, pi) => {
              const subject = subjects[(di + pi) % subjects.length];
              const tid = allocEntry.subjects.find((x) => x.subject === subject)?.teacherId;
              const tName = s.staff.find((x) => x.id === tid)?.name || '-';
              return { time: t, subject, teacher: tName };
            }),
          }));
          return {
            ...s,
            allocation: [...s.allocation, allocEntry],
            timetables: { ...s.timetables, [clsName]: tt },
          };
        }),

      updateAllocation: (cls, { classTeacherId, subjects: nextSubjects }) =>
        setState((s) => {
          const nextAlloc = s.allocation.map((a) =>
            a.cls === cls
              ? {
                  ...a,
                  classTeacherId: classTeacherId ?? a.classTeacherId,
                  subjects: nextSubjects ?? a.subjects,
                }
              : a
          );
          const updatedClassAlloc = nextAlloc.find((a) => a.cls === cls);
          const currentTt = s.timetables[cls] || timetableFor(cls);
          const syncedTt = currentTt.map((dayObj) => ({
            ...dayObj,
            periods: dayObj.periods.map((p) => {
              const subAlloc = updatedClassAlloc?.subjects.find((x) => x.subject === p.subject);
              const tName = s.staff.find((x) => x.id === subAlloc?.teacherId)?.name || p.teacher;
              return { ...p, teacher: tName };
            }),
          }));
          return {
            ...s,
            allocation: nextAlloc,
            timetables: { ...s.timetables, [cls]: syncedTt },
          };
        }),

      updateTimetableCell: (cls, day, time, subject) =>
        setState((s) => {
          const alloc = s.allocation.find((a) => a.cls === cls);
          const subAlloc = alloc?.subjects.find((x) => x.subject === subject);
          const tName = s.staff.find((x) => x.id === subAlloc?.teacherId)?.name || '-';
          const current = s.timetables[cls] || timetableFor(cls);
          const updated = current.map((d) =>
            d.day !== day
              ? d
              : {
                  ...d,
                  periods: d.periods.map((p) => (p.time === time ? { ...p, subject, teacher: tName } : p)),
                }
          );
          return { ...s, timetables: { ...s.timetables, [cls]: updated } };
        }),

      // -------- Staff --------
      addStaff: (f) => {
        const firstWord = f.name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'user';
        const username = `${f.role === 'Teacher' ? 't' : 's'}.${firstWord}${state.staff.length + 1}`;
        const password = `${f.role.slice(0, 3).toLowerCase()}@${1000 + state.staff.length}`;
        const created = {
          id: Date.now(),
          name: f.name.trim(),
          role: f.role,
          subject: f.role === 'Teacher' ? f.subject : '-',
          phone: f.phone?.trim() || '-',
          status: 'Active',
          username,
          password,
        };
        setState((s) => ({ ...s, staff: [...s.staff, created] }));
        return created;
      },

      updateStaff: (id, patch) =>
        setState((s) => ({
          ...s,
          staff: s.staff.map((st) => (st.id === id ? { ...st, ...patch } : st)),
        })),

      resetStaffPassword: (id) => {
        const newPw = `pass@${Math.floor(1000 + Math.random() * 9000)}`;
        setState((s) => ({
          ...s,
          staff: s.staff.map((st) => (st.id === id ? { ...st, password: newPw } : st)),
        }));
        return newPw;
      },

      // -------- Attendance --------
      saveAttendance: (date, cls, marksMap) =>
        setState((s) => {
          const dayRecs = s.attendanceRecords[date] || {};
          const updatedDay = { ...dayRecs, [cls]: marksMap };
          const updatedStudents = s.students.map((st) => {
            if (st.cls !== cls) return st;
            const m = marksMap[st.id];
            if (!m) return st;
            const delta = m === 'Absent' ? -1 : 0;
            return { ...st, attendance: Math.max(50, Math.min(100, st.attendance + delta)) };
          });
          return {
            ...s,
            attendanceRecords: { ...s.attendanceRecords, [date]: updatedDay },
            students: updatedStudents,
          };
        }),

      // -------- Fees --------
      collectFee: (feeId, amount, mode = 'Cash') => {
        const current = state.fees.find((f) => f.id === feeId);
        if (!current) return null;
        const payAmt = Math.min(current.total - current.paid, Math.max(0, Number(amount) || current.total - current.paid));
        const newPaid = current.paid + payAmt;
        const status = newPaid >= current.total ? 'Paid' : newPaid > 0 ? 'Partial' : current.status;
        const receiptNo = current.receiptNo || `RCP-${Math.floor(3000 + Math.random() * 6000)}`;
        const updated = {
          ...current,
          paid: newPaid,
          status,
          mode,
          paidDate: TODAY_LABEL,
          receiptNo,
          lastPaidAmount: payAmt,
        };
        setState((s) => ({
          ...s,
          fees: s.fees.map((f) => (f.id === feeId ? updated : f)),
        }));
        return updated;
      },

      generateMonthlyFees: (monthLabel, amount = 4500) =>
        setState((s) => {
          const existingIds = new Set(s.fees.filter((f) => f.month === monthLabel).map((f) => f.studentId || f.id));
          const stamp = Date.now().toString().slice(-3);
          const newRows = s.students
            .filter((st) => !existingIds.has(st.id))
            .map((st) => ({
              id: Number(`${st.id}${stamp}`),
              studentId: st.id,
              student: st.name,
              cls: st.cls,
              month: monthLabel.trim(),
              total: Math.max(100, Number(amount) || 4500),
              paid: 0,
              status: 'Due',
              due: `10 ${monthLabel.trim().split(' ')[0]} 2026`,
              mode: '-',
              paidDate: '-',
              receiptNo: '',
            }));
          return { ...s, fees: [...newRows, ...s.fees] };
        }),

      // -------- Marks & Results --------
      saveClassMarks: (exam, cls, subjectIdx, scoreMap) =>
        setState((s) => {
          const list = s.examResults[exam] || [];
          const nextList = list.map((r) => {
            if (r.cls !== cls || scoreMap[r.id] === undefined) return r;
            const nextMarks = [...r.marks];
            nextMarks[subjectIdx] = Math.max(0, Math.min(100, Number(scoreMap[r.id]) || 0));
            const total = nextMarks.reduce((a, b) => a + b, 0);
            const pct = Math.round((total / (subjects.length * 100)) * 100);
            return { ...r, marks: nextMarks, total, pct, grade: calcGrade(pct) };
          });
          return { ...s, examResults: { ...s.examResults, [exam]: nextList } };
        }),

      // -------- Assignments --------
      addAssignment: ({ title, subject, cls, teacherId, due }) =>
        setState((s) => {
          const alloc = s.allocation.find((a) => a.cls === cls);
          const resolvedTeacher =
            teacherId || alloc?.subjects.find((x) => x.subject === subject)?.teacherId || 1;
          const total = s.students.filter((st) => st.cls === cls).length;
          return {
            ...s,
            assignments: [
              {
                id: Date.now(),
                title: title.trim(),
                subject,
                cls,
                teacherId: resolvedTeacher,
                due: due || '30 Nov 2026',
                submitted: 0,
                total,
                status: 'Pending',
                submittedBy: [],
              },
              ...s.assignments,
            ],
          };
        }),

      submitHomework: (assignmentId, studentId) =>
        setState((s) => ({
          ...s,
          assignments: s.assignments.map((a) => {
            if (a.id !== assignmentId) return a;
            const prev = a.submittedBy || [];
            if (prev.includes(studentId)) return a;
            const nextSubmitted = Math.min(a.total, a.submitted + 1);
            return {
              ...a,
              submitted: nextSubmitted,
              submittedBy: [...prev, studentId],
              status: nextSubmitted >= a.total ? 'Submitted' : a.status,
            };
          }),
        })),

      // -------- Notices & Events --------
      addNotice: ({ title, body, audience }) =>
        setState((s) => ({
          ...s,
          notices: [
            { id: Date.now(), title: title.trim(), body: body.trim(), audience, date: TODAY_LABEL },
            ...s.notices,
          ],
        })),

      deleteNotice: (id) =>
        setState((s) => ({ ...s, notices: s.notices.filter((n) => n.id !== id) })),

      addEvent: ({ title, date, type }) =>
        setState((s) => ({
          ...s,
          events: [...s.events, { id: Date.now(), title: title.trim(), date: date || TODAY_LABEL, type }],
        })),

      deleteEvent: (id) =>
        setState((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) })),

      // -------- Leaves --------
      updateLeaveStatus: (kind, id, status) =>
        setState((s) => ({
          ...s,
          [kind === 'staff' ? 'staffLeaves' : 'studentLeaves']: s[
            kind === 'staff' ? 'staffLeaves' : 'studentLeaves'
          ].map((l) => (l.id === id ? { ...l, status } : l)),
        })),

      applyStaffLeave: ({ name, type, from, to }) =>
        setState((s) => ({
          ...s,
          staffLeaves: [
            { id: Date.now(), name, type, from, to: to || from, status: 'Pending' },
            ...s.staffLeaves,
          ],
        })),

      applyStudentLeave: ({ student, cls, from, to, reason }) =>
        setState((s) => ({
          ...s,
          studentLeaves: [
            { id: Date.now(), student, cls, from, to: to || from, reason: reason.trim(), status: 'Pending' },
            ...s.studentLeaves,
          ],
        })),

      // -------- Transport --------
      addRoute: (r) =>
        setState((s) => ({
          ...s,
          routes: [
            ...s.routes,
            {
              id: Date.now(),
              name: r.name.trim(),
              bus: r.bus.trim(),
              driver: r.driver.trim() || '-',
              phone: r.phone.trim() || '-',
              pickup: r.pickup || '07:15',
              drop: r.drop || '14:40',
              stops: r.stops.split(',').map((x) => x.trim()).filter(Boolean),
              students: Math.max(0, Number(r.students) || 0),
            },
          ],
        })),

      deleteRoute: (id) =>
        setState((s) => ({ ...s, routes: s.routes.filter((r) => r.id !== id) })),

      // -------- Library --------
      issueBook: ({ studentName, bookTitle }) =>
        setState((s) => {
          const st = s.students.find((x) => x.name === studentName);
          if (!st) return s;
          return {
            ...s,
            libraryIssues: [
              {
                id: Date.now(),
                student: st.name,
                cls: st.cls,
                book: bookTitle,
                issued: TODAY_LABEL,
                due: '09 Dec 2026',
                status: 'Issued',
              },
              ...s.libraryIssues,
            ],
            libraryCatalog: s.libraryCatalog.map((b) =>
              b.title === bookTitle && b.available > 0 ? { ...b, available: b.available - 1 } : b
            ),
          };
        }),

      returnBook: (id) =>
        setState((s) => {
          const issue = s.libraryIssues.find((l) => l.id === id);
          return {
            ...s,
            libraryIssues: s.libraryIssues.map((l) => (l.id === id ? { ...l, status: 'Returned' } : l)),
            libraryCatalog: issue
              ? s.libraryCatalog.map((b) =>
                  b.title === issue.book ? { ...b, available: Math.min(b.copies, b.available + 1) } : b
                )
              : s.libraryCatalog,
          };
        }),

      addBookToCatalog: ({ title, author, category, copies }) =>
        setState((s) => ({
          ...s,
          libraryCatalog: [
            ...s.libraryCatalog,
            {
              id: Date.now(),
              title: title.trim(),
              author: author.trim() || '-',
              category: category.trim() || 'General',
              copies: Math.max(1, Number(copies) || 1),
              available: Math.max(1, Number(copies) || 1),
            },
          ],
        })),

      // -------- Help Desk --------
      addHelpdeskTicket: ({ from, studentId, subject, text }) =>
        setState((s) => ({
          ...s,
          helpdesk: [
            {
              id: Date.now(),
              from,
              studentId: studentId || null,
              subject: subject.trim(),
              text: (text || subject).trim(),
              date: TODAY_LABEL,
              status: 'Open',
              reply: '',
            },
            ...s.helpdesk,
          ],
        })),

      replyHelpdeskTicket: (id, reply) =>
        setState((s) => ({
          ...s,
          helpdesk: s.helpdesk.map((m) =>
            m.id === id ? { ...m, status: 'Resolved', reply: reply?.trim() || 'Resolved by School Office' } : m
          ),
        })),

      // -------- Diary --------
      addDiaryEntry: ({ cls, teacherId, subject, toStudentId, toLabel, text }) =>
        setState((s) => ({
          ...s,
          diary: [
            {
              id: Date.now(),
              cls,
              teacherId,
              subject,
              toStudentId: toStudentId ? Number(toStudentId) : null,
              toLabel,
              text: text.trim(),
              date: TODAY_LABEL,
            },
            ...s.diary,
          ],
        })),
    };

    return {
      ...state,
      classes,
      teachers,
      studentsOf,
      teacherName,
      teacherClasses,
      classTeacherOf,
      getTimetable,
      getTeacherTimetable,
      actions,
    };
  }, [state]);

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
