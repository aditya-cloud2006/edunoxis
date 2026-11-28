import { useMemo, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AttendanceMarker,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Modal,
  PageHead,
  PaginationBar,
  Stat,
  Table,
  getSchoolLabels,
  useToast,
} from '@school/ui';
import { TODAY, usePortalAuth } from '@school/store';

function useTeacherClasses() {
  const { client } = usePortalAuth();
  return useQuery({ queryKey: ['teacher', 'classes'], queryFn: () => client.get('/api/v1/teacher/classes') });
}

function useClassStudents(classId) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['teacher', 'students', classId],
    queryFn: () => client.get(`/api/v1/teacher/classes/${classId}/students`),
    enabled: Boolean(classId),
  });
}

function TeacherHome({ allocations, classTeacherClasses, notices, timetable }) {
  const { school } = usePortalAuth();
  const labels = getSchoolLabels(school);
  const uniqueClasses = useMemo(() => {
    const map = new Map();
    for (const c of classTeacherClasses) map.set(c.id, c);
    for (const a of allocations) if (a.cls) map.set(a.cls.id, a.cls);
    return [...map.values()];
  }, [allocations, classTeacherClasses]);

  const totalStudents = uniqueClasses.reduce((s, c) => s + (c._count?.students ?? 0), 0);

  return (
    <>
      <PageHead title="Teacher Workspace" subtitle={`Today (${TODAY}) · ${labels.unitPlural} & subject allocations`} />
      <div className="kpis">
        <Stat label={`Assigned ${labels.unitPlural}`} value={uniqueClasses.length} hint={`${classTeacherClasses.length} as ${labels.unitTeacher}`} />
        <Stat label="Subject Allocations" value={allocations.length} hint="Authorized subjects" />
        <Stat label="Students Taught" value={totalStudents} hint={`Across assigned ${labels.unitPlural.toLowerCase()}`} />
        <Stat label="Weekly Periods" value={timetable.length} hint="Scheduled slots" />
      </div>

      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>My Allocations</h3>
          {!allocations.length && !classTeacherClasses.length ? (
            <p className="muted">No {labels.unitPlural.toLowerCase()} assigned yet. Contact your Principal.</p>
          ) : (
            <>
              {classTeacherClasses.map((c) => (
                <div className="list-item" key={`ct-${c.id}`}>
                  <div className="grow"><b>{labels.unit} {c.name}</b><small className="muted">{labels.unitTeacher} · {c._count?.students ?? 0} students</small></div>
                  <Badge>{labels.unitTeacher}</Badge>
                </div>
              ))}
              {allocations.map((a) => (
                <div className="list-item" key={a.id}>
                  <div className="grow"><b>{a.cls?.name} — {a.subject}</b><small className="muted">{a.cls?._count?.students ?? 0} students</small></div>
                  <Badge>Subject</Badge>
                </div>
              ))}
            </>
          )}
        </Card>

        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Staff & School Notices</h3>
          {!notices.length ? (
            <p className="muted">No notices posted.</p>
          ) : (
            notices.slice(0, 6).map((n) => (
              <div className="list-item" key={n.id}>
                <div className="grow">
                  <b>{n.title}</b>
                  <small className="muted">{n.body}</small>
                </div>
                <Badge>{n.audience}</Badge>
              </div>
            ))
          )}
        </Card>
      </div>
    </>
  );
}

function TeacherAttendance({ classes }) {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [date, setDate] = useState(TODAY);
  const [draft, setDraft] = useState(null);

  const activeClassId = classId || classes[0]?.id || '';
  const { data: stuData, isLoading: stuLoad } = useClassStudents(activeClassId);
  const { data: attData } = useQuery({
    queryKey: ['teacher', 'att', activeClassId, date],
    queryFn: () => client.get(`/api/v1/teacher/classes/${activeClassId}/attendance`, { query: { date } }),
    enabled: Boolean(activeClassId),
  });
  const { data: histData } = useQuery({
    queryKey: ['teacher', 'att-history', activeClassId],
    queryFn: () => client.get(`/api/v1/teacher/classes/${activeClassId}/attendance/history`, { query: { limit: 15 } }),
    enabled: Boolean(activeClassId),
  });

  const saveMut = useMutation({
    mutationFn: (payload) => client.put(`/api/v1/teacher/classes/${activeClassId}/attendance`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher', 'att', activeClassId] });
      qc.invalidateQueries({ queryKey: ['teacher', 'att-history', activeClassId] });
    },
  });

  if (!classes.length) return <EmptyState title="No classes assigned for attendance" />;

  const students = stuData?.students || [];
  const existingMap = Object.fromEntries((attData?.records || []).map((r) => [r.studentId, r.status === 'PRESENT' ? 'P' : 'A']));
  const currentMap = draft || Object.fromEntries(students.map((s) => [s.id, existingMap[s.id] || 'P']));

  const handleSave = async () => {
    try {
      const marks = Object.fromEntries(students.map((s) => [s.id, (currentMap[s.id] || 'P') === 'P' ? 'PRESENT' : 'ABSENT']));
      const res = await saveMut.mutateAsync({ date, marks });
      setDraft(null);
      show(`Attendance saved for ${res.count} students`);
    } catch (err) {
      show(err?.message || 'Save failed');
    }
  };

  return (
    <>
      <PageHead title="Mark Attendance" subtitle="Class-scoped attendance register and recent history">
        <select value={activeClassId} onChange={(e) => { setClassId(e.target.value); setDraft(null); }} style={{ width: 'auto' }}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" max={TODAY} value={date} onChange={(e) => { setDate(e.target.value); setDraft(null); }} style={{ width: 'auto' }} />
      </PageHead>

      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Roll Call ({date})</h3>
          {stuLoad ? (
            <LoadingState rows={4} />
          ) : !students.length ? (
            <p className="muted">No students enrolled in this section.</p>
          ) : (
            <AttendanceMarker
              students={students}
              attendance={currentMap}
              onToggle={(sid) => setDraft({ ...currentMap, [sid]: currentMap[sid] === 'P' ? 'A' : 'P' })}
              onMarkAll={(v) => setDraft(Object.fromEntries(students.map((s) => [s.id, v])))}
              onSave={handleSave}
              saveLabel={saveMut.isPending ? 'Saving…' : 'Submit Attendance'}
            />
          )}
        </Card>

        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Recent History</h3>
          {!(histData?.history || []).length ? (
            <p className="muted">No previous records for this class.</p>
          ) : (
            (histData?.history || []).map((h) => (
              <div className="list-item" key={h.date}>
                <div className="grow">
                  <b>{h.date} — {h.pct}%</b>
                  <small className="muted">{h.absentNames?.length ? `Absent: ${h.absentNames.join(', ')}` : '100% present'}</small>
                </div>
                <Badge>{h.presentCount}/{h.totalCount}</Badge>
              </div>
            ))
          )}
        </Card>
      </div>
      {toast}
    </>
  );
}

function TeacherMarks({ allocations }) {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [allocIdx, setAllocIdx] = useState(0);
  const [examName, setExamName] = useState('Half Yearly');
  const [maxScore, setMaxScore] = useState(100);
  const [draftScores, setDraftScores] = useState({});

  const alloc = allocations[allocIdx];
  const classId = alloc?.classId || '';
  const subject = alloc?.subject || '';

  const { data: stuData, isLoading: stuLoad } = useClassStudents(classId);
  const { data: marksData } = useQuery({
    queryKey: ['teacher', 'marks', classId, subject, examName],
    queryFn: () => client.get(`/api/v1/teacher/classes/${classId}/marks`, { query: { exam: examName, subject } }),
    enabled: Boolean(classId && subject),
  });

  const saveMut = useMutation({
    mutationFn: (payload) => client.put(`/api/v1/teacher/classes/${classId}/marks`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher', 'marks', classId, subject, examName] }),
  });

  if (!allocations.length) return <EmptyState title="No subject allocations assigned to you" />;

  const students = stuData?.students || [];
  const serverMap = Object.fromEntries((marksData?.marks || []).map((m) => [m.studentId, m.score]));

  const submitMarks = async (e) => {
    e.preventDefault();
    const scores = {};
    for (const s of students) {
      const val = draftScores[s.id] !== undefined ? draftScores[s.id] : serverMap[s.id];
      if (val !== undefined && val !== '') scores[s.id] = Number(val);
    }
    if (!Object.keys(scores).length) return show('Enter at least one score before saving');
    try {
      const res = await saveMut.mutateAsync({ examName, subject, maxScore: Number(maxScore), scores });
      setDraftScores({});
      show(`Saved ${subject} marks for ${res.count} students`);
    } catch (err) {
      show(err?.message || 'Failed to save marks');
    }
  };

  return (
    <>
      <PageHead title="Enter Exam Marks" subtitle="Scoped strictly to your allocated class & subject">
        <select value={allocIdx} onChange={(e) => { setAllocIdx(Number(e.target.value)); setDraftScores({}); }} style={{ width: 'auto' }}>
          {allocations.map((a, idx) => <option key={a.id} value={idx}>{a.cls?.name} — {a.subject}</option>)}
        </select>
        <select value={examName} onChange={(e) => { setExamName(e.target.value); setDraftScores({}); }} style={{ width: 'auto' }}>
          {['Half Yearly', 'Unit Test 1', 'Annual Exam'].map((ex) => <option key={ex} value={ex}>{ex}</option>)}
        </select>
      </PageHead>

      <Card>
        {stuLoad ? <LoadingState /> : (
          <form onSubmit={submitMarks}>
            <div className="row" style={{ marginBottom: 14, gap: 10 }}>
              <label style={{ fontSize: 13 }}>Max Marks:</label>
              <input type="number" min={1} max={1000} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} style={{ width: 90 }} />
              <div className="grow" />
              <button type="submit" className="btn" disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving…' : 'Save Subject Marks'}
              </button>
            </div>
            <Table
              pageSize={100}
              cols={[
                { key: 'roll', label: 'Roll' },
                { key: 'name', label: 'Student' },
                { key: 'admNo', label: 'Adm No' },
                {
                  key: 'score',
                  label: `${subject} Score (/ ${maxScore})`,
                  render: (s) => (
                    <input
                      type="number"
                      min={0}
                      max={maxScore}
                      value={draftScores[s.id] !== undefined ? draftScores[s.id] : (serverMap[s.id] ?? '')}
                      onChange={(e) => setDraftScores({ ...draftScores, [s.id]: e.target.value })}
                      style={{ width: 90 }}
                    />
                  ),
                },
              ]}
              rows={students}
            />
          </form>
        )}
      </Card>
      {toast}
    </>
  );
}

function TeacherHomework({ allocations }) {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [openAdd, setOpenAdd] = useState(false);
  const [subsId, setSubsId] = useState(null);
  const [form, setForm] = useState({ allocIdx: 0, title: '', dueDate: TODAY });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['teacher', 'homework', page],
    queryFn: () => client.get('/api/v1/teacher/homework', { query: { page, limit: 25 } }),
  });
  const { data: subsData } = useQuery({
    queryKey: ['teacher', 'hw-subs', subsId],
    queryFn: () => client.get(`/api/v1/teacher/homework/${subsId}/submissions`),
    enabled: Boolean(subsId),
  });
  const createMut = useMutation({
    mutationFn: (payload) => client.post('/api/v1/teacher/homework', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher', 'homework'] }),
  });

  const assignments = data?.assignments || [];

  const handleAdd = async (e) => {
    e.preventDefault();
    const alloc = allocations[form.allocIdx];
    if (!alloc) return show('No allocated subject selected');
    try {
      await createMut.mutateAsync({
        classId: alloc.classId,
        subject: alloc.subject,
        title: form.title.trim(),
        dueDate: form.dueDate,
      });
      setOpenAdd(false);
      setForm({ allocIdx: 0, title: '', dueDate: TODAY });
      show('Homework assigned');
    } catch (err) {
      show(err?.message || 'Failed to create homework');
    }
  };

  return (
    <>
      <PageHead title="Homework & Submissions" subtitle="Assign tasks for your allocated classes and verify completions">
        {allocations.length > 0 && <button type="button" className="btn" onClick={() => setOpenAdd(true)}>+ Assign Homework</button>}
      </PageHead>

      {isLoading ? <LoadingState /> : error ? <ErrorState error={error} onRetry={refetch} /> : !assignments.length ? <EmptyState title="No homework posted yet" /> : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'title', label: 'Title' },
              { key: 'cls', label: 'Class', render: (r) => r.cls?.name || '—' },
              { key: 'subject', label: 'Subject' },
              { key: 'dueDate', label: 'Due Date' },
              { key: 'subs', label: 'Submissions', render: (r) => <Badge>{r._count?.submissions ?? 0} submitted</Badge> },
              { key: 'act', label: 'Roster', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setSubsId(r.id)}>View</button> },
            ]}
            rows={assignments}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}

      {openAdd && (
        <Modal title="Assign Homework" onClose={() => setOpenAdd(false)}>
          <form onSubmit={handleAdd}>
            <Field label="Class & Subject">
              <select value={form.allocIdx} onChange={(e) => setForm({ ...form, allocIdx: Number(e.target.value) })}>
                {allocations.map((a, idx) => <option key={a.id} value={idx}>{a.cls?.name} — {a.subject}</option>)}
              </select>
            </Field>
            <Field label="Title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
            <Field label="Due Date"><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required /></Field>
            <button type="submit" className="btn" style={{ width: '100%' }}>Publish Homework</button>
          </form>
        </Modal>
      )}

      {subsId && (
        <Modal title={`Submissions — ${subsData?.assignment?.title || ''}`} onClose={() => setSubsId(null)}>
          {(subsData?.students || []).map((st) => (
            <div className="list-item" key={st.id}>
              <div className="grow"><b>{st.roll}. {st.name}</b></div>
              <Badge>{st.submitted ? 'SUBMITTED' : 'PENDING'}</Badge>
            </div>
          ))}
        </Modal>
      )}
      {toast}
    </>
  );
}

function TeacherDiary({ classes, allocations }) {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ classId: classes[0]?.id || '', subject: allocations[0]?.subject || 'General', toLabel: 'All Class', text: '' });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['teacher', 'diary', page],
    queryFn: () => client.get('/api/v1/teacher/diary', { query: { page, limit: 25 } }),
  });

  const postMut = useMutation({
    mutationFn: (payload) => client.post('/api/v1/teacher/diary', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher', 'diary'] }),
  });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await postMut.mutateAsync({ ...form, classId: form.classId || classes[0]?.id });
      setForm({ ...form, text: '' });
      show('Diary remark posted');
    } catch (err) {
      show(err?.message || 'Failed to post diary remark');
    }
  };

  return (
    <>
      <PageHead title="Student Diary Remarks" subtitle="Daily class notes shared with parents" />
      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Write Diary Note</h3>
          <form onSubmit={submit}>
            <Field label="Class">
              <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Subject"><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required /></Field>
            <Field label="Addressed To"><input value={form.toLabel} onChange={(e) => setForm({ ...form, toLabel: e.target.value })} required /></Field>
            <Field label="Note"><textarea rows={3} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} required /></Field>
            <button type="submit" className="btn" disabled={postMut.isPending}>Post Diary Note</button>
          </form>
        </Card>
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Published Notes</h3>
          {isLoading ? <LoadingState /> : error ? <ErrorState error={error} onRetry={refetch} /> : !(data?.diary || []).length ? <EmptyState title="No diary notes yet" /> : (
            <>
              {(data?.diary || []).map((d) => (
                <div className="list-item" key={d.id}>
                  <div className="grow">
                    <b>{d.cls?.name} · {d.subject} ({d.toLabel})</b>
                    <small className="muted">{d.text}</small>
                  </div>
                </div>
              ))}
              <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
            </>
          )}
        </Card>
      </div>
      {toast}
    </>
  );
}

function TeacherTimetable({ timetable }) {
  return (
    <>
      <PageHead title="My Teaching Timetable" subtitle="Weekly scheduled periods across classes" />
      {!timetable.length ? (
        <EmptyState title="No timetable slots assigned" />
      ) : (
        <Card>
          <Table
            pageSize={100}
            cols={[
              { key: 'day', label: 'Day' },
              { key: 'time', label: 'Time' },
              { key: 'cls', label: 'Class', render: (r) => r.cls?.name || '—' },
              { key: 'subject', label: 'Subject' },
            ]}
            rows={timetable}
          />
        </Card>
      )}
    </>
  );
}

function TeacherLeaves() {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [form, setForm] = useState({ leaveType: 'Casual Leave', fromDate: TODAY, toDate: TODAY, reason: '' });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['teacher', 'leaves'],
    queryFn: () => client.get('/api/v1/teacher/leaves'),
  });

  const applyMut = useMutation({
    mutationFn: (payload) => client.post('/api/v1/teacher/leaves', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher', 'leaves'] }),
  });

  const decideStudentMut = useMutation({
    mutationFn: ({ id, status }) => client.patch(`/api/v1/teacher/leaves/student/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher', 'leaves'] }),
  });

  if (isLoading) return <LoadingState label="Loading leave requests…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const myLeaves = data?.myLeaves || [];
  const studentLeaves = data?.studentLeaves || [];

  return (
    <>
      <PageHead title="Leaves & Approvals" subtitle="Apply for staff leave and review your homeroom student requests" />
      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Apply Staff Leave</h3>
          <form onSubmit={(e) => { e.preventDefault(); applyMut.mutateAsync(form).then(() => { setForm({ leaveType: 'Casual Leave', fromDate: TODAY, toDate: TODAY, reason: '' }); show('Leave applied'); }).catch((err) => show(err.message)); }}>
            <Field label="Type"><input value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} required /></Field>
            <div className="row" style={{ gap: 10 }}>
              <Field label="From"><input type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} required /></Field>
              <Field label="To"><input type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} required /></Field>
            </div>
            <Field label="Reason"><textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
            <button type="submit" className="btn" disabled={applyMut.isPending}>Submit Request</button>
          </form>
          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '16px 0' }} />
          {myLeaves.map((l) => (
            <div className="list-item" key={l.id}>
              <div className="grow"><b>{l.leaveType}</b><small className="muted">{l.fromDate} → {l.toDate}</small></div>
              <Badge>{l.status}</Badge>
            </div>
          ))}
        </Card>

        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Student Leaves (Class Teacher)</h3>
          {!studentLeaves.length ? (
            <p className="muted">No pending or past student leave requests for your homeroom.</p>
          ) : (
            studentLeaves.map((l) => (
              <div className="list-item" key={l.id}>
                <div className="grow">
                  <b>{l.student?.name} ({l.student?.cls?.name})</b>
                  <small className="muted">{l.fromDate} → {l.toDate} · {l.reason}</small>
                </div>
                {l.status === 'PENDING' ? (
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="btn sm" onClick={() => decideStudentMut.mutateAsync({ id: l.id, status: 'APPROVED' }).then(() => show('Approved')).catch((e) => show(e.message))}>Approve</button>
                    <button type="button" className="btn ghost sm" onClick={() => decideStudentMut.mutateAsync({ id: l.id, status: 'REJECTED' }).then(() => show('Rejected')).catch((e) => show(e.message))}>Reject</button>
                  </div>
                ) : (
                  <Badge>{l.status}</Badge>
                )}
              </div>
            ))
          )}
        </Card>
      </div>
      {toast}
    </>
  );
}

export default function TeacherPortal() {
  const { client } = usePortalAuth();
  const { data: clsData, isLoading, error, refetch } = useTeacherClasses();
  const { data: ttData } = useQuery({ queryKey: ['teacher', 'timetable'], queryFn: () => client.get('/api/v1/teacher/timetable') });
  const { data: noticeData } = useQuery({ queryKey: ['teacher', 'notices'], queryFn: () => client.get('/api/v1/teacher/notices') });

  if (isLoading) return <LoadingState label="Loading teacher workspace…" rows={5} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const allocations = clsData?.allocations || [];
  const classTeacherClasses = clsData?.classTeacherClasses || [];
  const uniqueClasses = [...new Map([...classTeacherClasses, ...allocations.map((a) => a.cls).filter(Boolean)].map((c) => [c.id, c])).values()];
  const timetable = ttData?.slots || [];
  const notices = noticeData?.notices || [];

  return (
    <Routes>
      <Route index element={<TeacherHome allocations={allocations} classTeacherClasses={classTeacherClasses} notices={notices} timetable={timetable} />} />
      <Route path="attendance" element={<TeacherAttendance classes={uniqueClasses} />} />
      <Route path="marks" element={<TeacherMarks allocations={allocations} />} />
      <Route path="homework" element={<TeacherHomework allocations={allocations} />} />
      <Route path="diary" element={<TeacherDiary classes={uniqueClasses} allocations={allocations} />} />
      <Route path="timetable" element={<TeacherTimetable timetable={timetable} />} />
      <Route path="leaves" element={<TeacherLeaves />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
