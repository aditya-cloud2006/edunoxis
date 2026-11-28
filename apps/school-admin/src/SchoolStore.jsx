import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePortalAuth } from '@school/store';

export function useSchoolDashboard() {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'dashboard'], queryFn: () => client.get('/api/v1/school/dashboard') });
}

export function useSchoolSettings() {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'settings'], queryFn: () => client.get('/api/v1/school/settings') });
}

export function useSchoolClasses(enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'classes'], queryFn: () => client.get('/api/v1/school/classes'), enabled });
}

export function useSchoolTeachers(enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'teachers'], queryFn: () => client.get('/api/v1/school/teachers'), enabled });
}

export function useSchoolStudents({ page = 1, q = '', classId = '', includeInactive = false } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'students', { page, q, classId, includeInactive }],
    queryFn: () =>
      client.get('/api/v1/school/students', {
        query: { page, limit: 25, q: q || undefined, classId: classId || undefined, includeInactive: includeInactive ? 'true' : undefined },
      }),
  });
}

export function useSchoolStaff(enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'staff'], queryFn: () => client.get('/api/v1/school/staff'), enabled });
}

export function useSchoolAttendanceSummary(date) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance-summary', date],
    queryFn: () => client.get('/api/v1/school/attendance/summary', { query: { date } }),
  });
}

export function useSchoolAttendanceOverview(date) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance-overview', date],
    queryFn: () => client.get('/api/v1/school/attendance/overview', { query: { date } }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
    enabled: Boolean(date),
  });
}

export function useSchoolAttendanceAbsentees({ date, classId = '', q = '', page = 1 } = {}, enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance-absentees', { date, classId, q, page }],
    queryFn: () =>
      client.get('/api/v1/school/attendance/absentees', {
        query: { date, classId: classId || undefined, q: q || undefined, page, limit: 50 },
      }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
    enabled: Boolean(enabled && date),
  });
}

export function useSchoolAttendanceClassDetail(classId, date) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance-class', classId, date],
    queryFn: () => client.get(`/api/v1/school/attendance/class/${classId}`, { query: { date } }),
    refetchOnWindowFocus: true,
    enabled: Boolean(classId && date),
  });
}

export function useSchoolAttendanceTrend(from, to, enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance-trend', from, to],
    queryFn: () => client.get('/api/v1/school/attendance/trend', { query: { from, to } }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
    enabled: Boolean(enabled && from && to),
  });
}

export function useSchoolAttendanceMonth(month, enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance-month', month],
    queryFn: () => client.get('/api/v1/school/attendance/month', { query: { month } }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
    enabled: Boolean(enabled && month),
  });
}

export function useSchoolAttendanceRecords(classId, date) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'attendance', classId, date],
    queryFn: () => client.get('/api/v1/school/attendance', { query: { classId, date } }),
    enabled: Boolean(classId && date),
  });
}

export function useSchoolTimetable(classId) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'timetable', classId],
    queryFn: () => client.get(`/api/v1/school/timetable/${classId}`),
    enabled: Boolean(classId),
  });
}

export function useSchoolFees({ page = 1, status = '', month = '', classId = '', q = '' } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'fees', { page, status, month, classId, q }],
    queryFn: () =>
      client.get('/api/v1/school/fees', {
        query: {
          page,
          limit: 25,
          status: status || undefined,
          month: month || undefined,
          classId: classId || undefined,
          q: q || undefined,
        },
      }),
  });
}

export function useSchoolFeePayments(feeId) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'fee-payments', feeId],
    queryFn: () => client.get(`/api/v1/school/fees/${feeId}/payments`),
    enabled: Boolean(feeId),
  });
}

export function useSchoolResults({ exam = 'Half Yearly', classId = '' } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'results', { exam, classId }],
    queryFn: () => client.get('/api/v1/school/results', { query: { exam, classId: classId || undefined } }),
  });
}

export function useSchoolAssignments({ page = 1, classId = '' } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'assignments', { page, classId }],
    queryFn: () => client.get('/api/v1/school/assignments', { query: { page, limit: 25, classId: classId || undefined } }),
  });
}

export function useSchoolAssignmentSubmissions(assignmentId) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'assignment-subs', assignmentId],
    queryFn: () => client.get(`/api/v1/school/assignments/${assignmentId}/submissions`),
    enabled: Boolean(assignmentId),
  });
}

export function useSchoolNotices(page = 1) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'notices', page],
    queryFn: () => client.get('/api/v1/school/notices', { query: { page, limit: 25 } }),
  });
}

export function useSchoolEvents() {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'events'], queryFn: () => client.get('/api/v1/school/events') });
}

export function useSchoolLeaves(page = 1, status = '') {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'leaves', { page, status }],
    queryFn: () => client.get('/api/v1/school/leaves', { query: { page, limit: 25, status: status || undefined } }),
  });
}

export function useSchoolRoutes(enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['school', 'routes'], queryFn: () => client.get('/api/v1/school/routes'), enabled });
}

export function useSchoolLibraryCatalog(page = 1) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'library-catalog', page],
    queryFn: () => client.get('/api/v1/school/library/catalog', { query: { page, limit: 25 } }),
  });
}

export function useSchoolLibraryIssues(page = 1, status = '') {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'library-issues', { page, status }],
    queryFn: () => client.get('/api/v1/school/library/issues', { query: { page, limit: 25, status: status || undefined } }),
  });
}

export function useSchoolHelpdesk(page = 1) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'helpdesk', page],
    queryFn: () => client.get('/api/v1/school/helpdesk', { query: { page, limit: 25 } }),
  });
}

export function useSchoolReport(kind, { page = 1, classId = '', status = '', date = '' } = {}, enabled = true) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['school', 'reports', kind, { page, classId, status, date }],
    queryFn: () =>
      client.get(`/api/v1/school/reports/${kind}`, {
        query: {
          page,
          limit: 25,
          classId: classId || undefined,
          status: status || undefined,
          date: date || undefined,
        },
      }),
    enabled,
  });
}

export function useSchoolMutations() {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const inv = (key) => qc.invalidateQueries({ queryKey: key ? ['school', key] : ['school'] });

  return {
    updateSettings: useMutation({ mutationFn: (b) => client.patch('/api/v1/school/settings', b), onSuccess: () => inv('settings') }),
    updateBranding: useMutation({
      mutationFn: (b) => client.patch('/api/v1/school/branding', b),
      onSuccess: () => {
        inv('settings');
      },
    }),
    createStudent: useMutation({ mutationFn: (b) => client.post('/api/v1/school/students', b), onSuccess: () => inv() }),
    updateStudent: useMutation({ mutationFn: ({ id, ...b }) => client.patch(`/api/v1/school/students/${id}`, b), onSuccess: () => inv() }),
    deleteStudent: useMutation({ mutationFn: (id) => client.del(`/api/v1/school/students/${id}`), onSuccess: () => inv() }),
    createClass: useMutation({ mutationFn: (b) => client.post('/api/v1/school/classes', b), onSuccess: () => inv('classes') }),
    updateAllocation: useMutation({ mutationFn: ({ classId, ...b }) => client.put(`/api/v1/school/allocation/${classId}`, b), onSuccess: () => inv('classes') }),
    saveTimetableSlot: useMutation({ mutationFn: ({ classId, ...b }) => client.put(`/api/v1/school/timetable/${classId}`, b), onSuccess: () => inv('timetable') }),
    createStaff: useMutation({ mutationFn: (b) => client.post('/api/v1/school/staff', b), onSuccess: () => inv('staff') }),
    resetStaffPassword: useMutation({ mutationFn: (id) => client.post(`/api/v1/school/staff/${id}/reset-password`, {}), onSuccess: () => inv('staff') }),
    setStaffStatus: useMutation({ mutationFn: ({ id, status }) => client.patch(`/api/v1/school/staff/${id}`, { status }), onSuccess: () => inv('staff') }),
    saveAttendance: useMutation({
      mutationFn: (b) => client.put('/api/v1/school/attendance', b),
      onSuccess: () => {
        inv('attendance');
        inv('attendance-summary');
        inv('attendance-overview');
        inv('attendance-absentees');
        inv('attendance-class');
        inv('attendance-trend');
        inv('attendance-month');
        inv('dashboard');
      },
    }),
    generateFees: useMutation({ mutationFn: (b) => client.post('/api/v1/school/fees/generate', b), onSuccess: () => { inv('fees'); inv('dashboard'); } }),
    collectFee: useMutation({ mutationFn: (b) => client.post('/api/v1/school/fees/collect', b), onSuccess: () => { inv('fees'); inv('fee-payments'); inv('dashboard'); } }),
    createAssignment: useMutation({ mutationFn: (b) => client.post('/api/v1/school/assignments', b), onSuccess: () => inv('assignments') }),
    createNotice: useMutation({ mutationFn: (b) => client.post('/api/v1/school/notices', b), onSuccess: () => { inv('notices'); inv('dashboard'); } }),
    deleteNotice: useMutation({ mutationFn: (id) => client.del(`/api/v1/school/notices/${id}`), onSuccess: () => { inv('notices'); inv('dashboard'); } }),
    createEvent: useMutation({ mutationFn: (b) => client.post('/api/v1/school/events', b), onSuccess: () => inv('events') }),
    deleteEvent: useMutation({ mutationFn: (id) => client.del(`/api/v1/school/events/${id}`), onSuccess: () => inv('events') }),
    decideLeave: useMutation({ mutationFn: ({ id, status }) => client.patch(`/api/v1/school/leaves/${id}`, { status }), onSuccess: () => { inv('leaves'); inv('dashboard'); } }),
    createRoute: useMutation({ mutationFn: (b) => client.post('/api/v1/school/routes', b), onSuccess: () => inv('routes') }),
    deleteRoute: useMutation({ mutationFn: (id) => client.del(`/api/v1/school/routes/${id}`), onSuccess: () => inv('routes') }),
    addBook: useMutation({ mutationFn: (b) => client.post('/api/v1/school/library/books', b), onSuccess: () => inv('library-catalog') }),
    issueBook: useMutation({ mutationFn: (b) => client.post('/api/v1/school/library/issues', b), onSuccess: () => { inv('library-catalog'); inv('library-issues'); } }),
    returnBook: useMutation({ mutationFn: (id) => client.post(`/api/v1/school/library/issues/${id}/return`, {}), onSuccess: () => { inv('library-catalog'); inv('library-issues'); inv('dashboard'); } }),
    replyTicket: useMutation({ mutationFn: ({ id, reply }) => client.post(`/api/v1/school/helpdesk/${id}/reply`, { reply }), onSuccess: () => { inv('helpdesk'); inv('dashboard'); } }),
  };
}
