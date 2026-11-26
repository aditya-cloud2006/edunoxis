import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { days, examList, periodTimes, subjects } from '@school/shared';
import { TODAY, useErp } from '@school/store';
import {
  AdminLayout, AttendanceMarker, Badge, Card, ConfirmModal, Field, GoogleSignInButton, Modal, PageHead, Stat, Table, ThemeToggle, consumeSsoLaunchHash, postApiJson, useToast,
} from '@school/ui';

const getSavedTeacherId = () => {
  try { return Number(localStorage.getItem('teacherId')) || 0; } catch { return 0; }
};

function useCurrentTeacher() {
  const { teachers } = useErp();
  const id = getSavedTeacherId();
  return teachers.find((t) => t.id === id) || teachers[0];
}

const nav = [
  { to: '', label: 'Dashboard', icon: '▣' },
  { to: 'classes', label: 'My Classes', icon: '☺' },
  { to: 'attendance', label: 'Attendance', icon: '✔' },
  { to: 'homework', label: 'Homework', icon: '☰' },
  { to: 'marks', label: 'Marks Entry', icon: '✎' },
  { to: 'diary', label: 'Parent Diary', icon: '✉' },
  { to: 'leave', label: 'Leave', icon: '⌂' },
  { to: 'timetable', label: 'Timetable', icon: '▦' },
  { to: 'notices', label: 'Notices', icon: '★' },
];

function TeacherLogin({ onLogin }) {
  const { teachers } = useErp();
  const [schoolCode, setSchoolCode] = useState('SVM-01');
  const [selectedId, setSelectedId] = useState(teachers[1]?.id || teachers[0]?.id || 1);
  const defaultTeacher = teachers.find((x) => x.id === Number(selectedId)) || teachers[0];
  const [username, setUsername] = useState(defaultTeacher?.username || '');
  const [password, setPassword] = useState(defaultTeacher?.password || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pickDemo = (val) => {
    setSelectedId(val);
    const found = teachers.find((x) => x.id === Number(val));
    if (found) {
      setUsername(found.username);
      setPassword(found.password);
      setErr('');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/login/teacher', {
        schoolCode: schoolCode.trim() || 'SVM-01',
        username: username.trim(),
        password,
      });
      try { if (data.token) localStorage.setItem('school_erp_token', data.token); } catch {}
      const match = teachers.find((t) => t.username.toLowerCase() === username.trim().toLowerCase()) || defaultTeacher;
      setBusy(false);
      onLogin(match.id);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    const match = teachers.find(
      (t) => t.username.toLowerCase() === username.trim().toLowerCase() && t.password === password
    );
    if (!match) {
      setErr('Invalid Login ID or Password');
      return;
    }
    onLogin(match.id);
  };

  const handleGoogleSignIn = async (idToken) => {
    setErr('');
    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/google', {
        idToken,
        schoolCode: schoolCode.trim() || undefined,
        portal: 'user',
      });
      try { if (data.token) localStorage.setItem('school_erp_token', data.token); } catch {}
      onLogin(defaultTeacher?.id || teachers[0]?.id || 1);
    } catch (apiErr) {
      setErr(apiErr.status ? apiErr.message : 'Unable to reach backend API for Google verification');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="landing">
      <div style={{ alignSelf: 'flex-end' }}><ThemeToggle /></div>
      <Card>
        <form onSubmit={submit} style={{ width: 'min(360px, 80vw)', textAlign: 'left' }}>
          <h2 style={{ marginBottom: 4 }}>Teacher <span style={{ color: 'var(--red)' }}>Sign In</span></h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Every teacher has an individual account. Sign in with credentials or Google Workspace.
          </p>
          <Field label="School Code">
            <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-01" />
          </Field>
          <Field label="Quick Demo Teacher">
            <select value={selectedId} onChange={(e) => pickDemo(e.target.value)}>
              {teachers.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.subject})</option>)}
            </select>
          </Field>
          <Field label="Login ID">
            <input required value={username} onChange={(e) => { setUsername(e.target.value); setErr(''); }} />
          </Field>
          <Field label="Password" error={err}>
            <input required type="password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />
          </Field>
          <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>

          <GoogleSignInButton
            text="signin_with"
            label="Sign in with Google"
            disabled={busy}
            onCredential={handleGoogleSignIn}
            onError={(msg) => setErr(msg)}
          />
        </form>
      </Card>
    </div>
  );
}

export function TeacherShell() {
  const { teachers, actions } = useErp();
  const [id, setId] = useState(() => {
    const sso = consumeSsoLaunchHash('school_erp_token');
    if (sso?.user) {
      const found =
        teachers.find(
          (x) =>
            (sso.user.username && x.username.toLowerCase() === sso.user.username.toLowerCase()) ||
            x.name.toLowerCase() === String(sso.user.name || '').toLowerCase()
        ) || teachers[0];
      if (found) {
        try { localStorage.setItem('teacherId', String(found.id)); } catch {}
        return found.id;
      }
    }
    return getSavedTeacherId();
  });
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useToast();
  const login = (v) => { try { localStorage.setItem('teacherId', String(v)); } catch {} setId(Number(v)); };
  const logout = () => { try { localStorage.removeItem('teacherId'); } catch {} setId(0); };
  const t = teachers.find((x) => x.id === id);
  if (!id || !t) return <TeacherLogin onLogin={login} />;
  return (
    <>
      <AdminLayout
        brand="Teacher Portal"
        sub={`${t.name} · ${t.subject}`}
        nav={nav}
        base=""
        user={t.name.split(' ').map((w) => w[0]).join('')}
        backTo={null}
        onLogout={logout}
        footerAction={
          <button type="button" className="btn ghost sm" onClick={() => setConfirmReset(true)}>
            ↺ Reset Demo Data
          </button>
        }
      />
      {confirmReset && (
        <ConfirmModal
          title="Reset Demo Data"
          message="Restore all teacher, student, attendance, homework, marks, and leave data to the initial demo state?"
          confirmLabel="Reset"
          onConfirm={() => {
            actions.resetDemoData();
            setConfirmReset(false);
            setToast('Demo data restored');
          }}
          onClose={() => setConfirmReset(false)}
        />
      )}
      {toast}
    </>
  );
}

const encode = (c) => encodeURIComponent(c);

export function TDashboard() {
  const { teacherClasses, classTeacherOf, getTeacherTimetable, studentLeaves, studentsOf, notices } = useErp();
  const t = useCurrentTeacher();
  const [dayIdx, setDayIdx] = useState(2);
  const mine = teacherClasses(t.id);
  const ct = classTeacherOf(t.id);
  const schedule = getTeacherTimetable(t.id)[dayIdx] || getTeacherTimetable(t.id)[0];
  const pendingLeaves = studentLeaves.filter((l) => ct.includes(l.cls) && l.status === 'Pending').length;
  const uniqueClasses = [...new Set(mine.map((m) => m.cls))];
  const totalStudents = uniqueClasses.reduce((a, c) => a + studentsOf(c).length, 0);
  const teacherNotices = notices.filter((n) => n.audience !== 'Parents');

  return (
    <>
      <PageHead
        title={`Welcome, ${t.name}`}
        subtitle={`${t.subject} Faculty${ct.length ? ` · Class Teacher of ${ct.join(', ')}` : ''}`}
      />
      <div className="grid g4">
        <Stat label="Assigned Classes" value={mine.length} />
        <Stat label="Total Students" value={totalStudents} />
        <Stat label="Periods Scheduled" value={schedule.periods.filter((p) => p.subject !== 'Free').length} />
        <Stat label="Pending Student Leaves" value={pendingLeaves} red />
      </div>
      <h3 style={{ margin: '18px 0 10px' }}>My Classes</h3>
      <div className="grid g4">
        {mine.map((m) => (
          <Link key={`${m.cls}-${m.subject}`} to={`/class/${encode(m.cls)}`} className="card">
            <div className="row"><b className="grow">{m.cls}</b>{ct.includes(m.cls) && <span className="badge bad">Class Teacher</span>}</div>
            <p className="muted" style={{ margin: '6px 0 0' }}>{m.subject} · {studentsOf(m.cls).length} students</p>
          </Link>
        ))}
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Card>
          <div className="row" style={{ marginBottom: 8 }}>
            <h3 className="grow">Daily Schedule ({days[dayIdx]})</h3>
            <select className="fit" value={dayIdx} onChange={(e) => setDayIdx(Number(e.target.value))}>
              {days.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </div>
          {schedule.periods.map((p, i) => (
            <div className="list-item" key={p.time}>
              <small>P{i + 1} · {p.time}</small>
              <div className="grow"><b>{p.subject === 'Free' ? 'Free Period' : p.cls}</b></div>
              {p.subject !== 'Free' && <span className="badge">{p.subject}</span>}
            </div>
          ))}
        </Card>
        <Card>
          <div className="row" style={{ marginBottom: 8 }}>
            <h3 className="grow">Staff & School Notices</h3>
            <Link to="/notices" className="muted">View all →</Link>
          </div>
          {teacherNotices.slice(0, 4).map((n) => (
            <div className="list-item" key={n.id}>
              <div className="grow"><b>{n.title}</b><small>{n.date} · {n.audience}</small></div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

export function TClasses() {
  const { teacherClasses, classTeacherOf, studentsOf } = useErp();
  const t = useCurrentTeacher();
  const ct = classTeacherOf(t.id);
  const mine = teacherClasses(t.id);

  return (
    <>
      <PageHead title="My Classes" subtitle="Classes and sections assigned to your teaching schedule" />
      <Card>
        <Table
          cols={[
            { label: 'Class', render: (r) => <b>{r.cls}</b> },
            { label: 'Subject', key: 'subject' },
            { label: 'Students', render: (r) => studentsOf(r.cls).length, numeric: true },
            { label: 'Role', render: (r) => (ct.includes(r.cls) ? <span className="badge bad">Class Teacher</span> : <span className="badge">Subject Teacher</span>) },
            { label: '', render: (r) => <Link className="btn sm" to={`/class/${encode(r.cls)}`}>Open Class</Link> },
          ]}
          rows={mine.map((m, idx) => ({ ...m, id: `${m.cls}-${idx}` }))}
        />
      </Card>
    </>
  );
}

export function TClassDetail() {
  const { cls: raw } = useParams();
  const cls = decodeURIComponent(raw);
  const { teacherClasses, classTeacherOf, studentsOf, attendanceRecords, actions } = useErp();
  const t = useCurrentTeacher();
  const [tab, setTab] = useState('Students');
  const mine = teacherClasses(t.id).map((m) => m.cls);
  if (!mine.includes(cls)) {
    return (
      <Card>
        <h3>Access Restricted</h3>
        <p className="muted">You are not assigned to {cls}, so its records are hidden.</p>
        <Link className="btn ghost sm" to="/classes">← Back to My Classes</Link>
      </Card>
    );
  }
  const isCT = classTeacherOf(t.id).includes(cls);
  const tabs = ['Students', 'Attendance', 'Homework', 'Marks', 'Diary'];

  return (
    <>
      <PageHead title={cls}>
        {isCT && <span className="badge bad">Class Teacher</span>}
        <Link className="btn ghost sm" to="/classes">← My Classes</Link>
      </PageHead>
      <div className="pills" style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {tabs.map((x) => <button type="button" key={x} className={`btn sm ${tab === x ? '' : 'ghost'}`} onClick={() => setTab(x)}>{x}</button>)}
      </div>
      {tab === 'Students' && (
        <Card>
          <Table
            cols={[
              { label: 'Roll', key: 'roll', numeric: true },
              { label: 'Name', key: 'name' },
              { label: 'Parent / Guardian', key: 'guardian' },
              { label: 'Phone', key: 'phone', numeric: true },
              { label: 'Attendance', render: (r) => `${r.attendance}%`, numeric: true },
            ]}
            rows={studentsOf(cls)}
          />
        </Card>
      )}
      {tab === 'Attendance' && (
        <AttendanceMarker
          classList={[cls]}
          studentsOf={studentsOf}
          attendanceRecords={attendanceRecords}
          today={TODAY}
          onSave={actions.saveAttendance}
        />
      )}
      {tab === 'Homework' && <HomeworkPanel classList={[cls]} />}
      {tab === 'Marks' && <MarksPanel classList={[cls]} />}
      {tab === 'Diary' && <DiaryPanel classList={[cls]} />}
    </>
  );
}

function ClassPick({ classList, cls, setCls }) {
  if (!classList.length) return <small className="muted">No classes assigned</small>;
  return classList.length > 1 ? (
    <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}>{classList.map((c) => <option key={c}>{c}</option>)}</select>
  ) : (
    <b>{cls}</b>
  );
}

function HomeworkPanel({ classList }) {
  const { assignments, studentsOf, actions } = useErp();
  const t = useCurrentTeacher();
  const [f, setF] = useState({ title: '', cls: classList[0] || '', due: '' });
  const [view, setView] = useState(null);
  const [toast, setToast] = useToast();

  const mine = assignments.filter((a) => a.teacherId === t.id && classList.includes(a.cls));

  const add = (e) => {
    e.preventDefault();
    if (!f.title.trim() || !f.cls) return setToast('Please enter a homework title');
    actions.addAssignment({ title: f.title, subject: t.subject, cls: f.cls, teacherId: t.id, due: f.due || '30 Nov 2026' });
    setF({ ...f, title: '', due: '' });
    setToast('Homework assigned and pushed to Parent App');
  };

  return (
    <>
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Assign Homework ({t.subject})</h3>
          <form onSubmit={add}>
            <Field label="Class">
              {classList.length > 1 ? (
                <select value={f.cls} onChange={(e) => setF({ ...f, cls: e.target.value })}>{classList.map((c) => <option key={c}>{c}</option>)}</select>
              ) : (
                <input readOnly value={f.cls} />
              )}
            </Field>
            <Field label="Assignment Title"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Chapter 5 Exercises" /></Field>
            <Field label="Due Date"><input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
            <button type="submit" className="btn">Publish Homework</button>
          </form>
        </Card>
      </div>
      <Card style={{ marginTop: 14 }}>
        <Table
          cols={[
            { label: 'Title', key: 'title' }, { label: 'Class', key: 'cls' }, { label: 'Due Date', key: 'due' },
            { label: 'Submissions', render: (r) => <div style={{ minWidth: 110 }}><small>{r.submitted}/{r.total}</small><div className="progress"><i style={{ width: `${r.total ? (r.submitted / r.total) * 100 : 0}%` }} /></div></div> },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            { label: '', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setView(r)}>View</button> },
          ]}
          rows={mine}
        />
      </Card>
      {view && (
        <Modal title={`${view.title} · ${view.cls}`} onClose={() => setView(null)}>
          {studentsOf(view.cls).map((st, idx) => {
            const isSub = (view.submittedBy || []).includes(st.id) || idx < view.submitted - (view.submittedBy || []).length;
            return (
              <div className="list-item" key={st.id}>
                <span className="grow">Roll {st.roll} · {st.name}</span>
                <Badge>{isSub ? 'Submitted' : 'Pending'}</Badge>
              </div>
            );
          })}
        </Modal>
      )}
      {toast}
    </>
  );
}

function MarksPanel({ classList }) {
  const { examResults, studentsOf, actions } = useErp();
  const t = useCurrentTeacher();
  const [cls, setCls] = useState(classList[0] || '');
  const [exam, setExam] = useState(examList[1]);
  const [marks, setMarks] = useState({});
  const [toast, setToast] = useToast();

  const idx = subjects.indexOf(t.subject);
  const examRows = examResults[exam] || [];

  useEffect(() => {
    setMarks({});
  }, [cls, exam]);

  if (!cls) return <Card><p className="muted">No classes assigned for marks entry.</p></Card>;

  const base = (id) => {
    const rec = examRows.find((r) => r.id === id);
    return rec && idx >= 0 ? rec.marks[idx] : 0;
  };
  const val = (id) => (marks[id] !== undefined ? marks[id] : base(id));

  const save = () => {
    const map = {};
    studentsOf(cls).forEach((s) => {
      map[s.id] = val(s.id);
    });
    actions.saveClassMarks(exam, cls, idx, map);
    setToast(`Saved ${t.subject} marks for ${cls} (${exam})`);
  };

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <ClassPick classList={classList} cls={cls} setCls={setCls} />
        <select className="fit" value={exam} onChange={(e) => setExam(e.target.value)}>{examList.map((x) => <option key={x}>{x}</option>)}</select>
        <span className="badge">{t.subject} · Max 100</span>
        <div className="grow" />
        <button type="button" className="btn" onClick={save}>Save Marks</button>
      </div>
      <Card>
        <Table
          cols={[
            { label: 'Roll', key: 'roll', numeric: true },
            { label: 'Student Name', key: 'name' },
            {
              label: 'Marks (0-100)',
              render: (r) => (
                <input
                  type="number"
                  min="0"
                  max="100"
                  style={{ width: 90 }}
                  value={val(r.id)}
                  onChange={(e) => setMarks({ ...marks, [r.id]: e.target.value })}
                />
              ),
            },
          ]}
          rows={studentsOf(cls)}
        />
      </Card>
      {toast}
    </>
  );
}

function DiaryPanel({ classList }) {
  const { diary, studentsOf, actions } = useErp();
  const t = useCurrentTeacher();
  const [cls, setCls] = useState(classList[0] || '');
  const [to, setTo] = useState('all');
  const [text, setText] = useState('');
  const [toast, setToast] = useToast();

  const send = (e) => {
    e.preventDefault();
    if (!text.trim() || !cls) return setToast('Please enter a message');
    const st = studentsOf(cls).find((x) => String(x.id) === to);
    actions.addDiaryEntry({
      cls,
      teacherId: t.id,
      subject: t.subject,
      toStudentId: st ? st.id : null,
      toLabel: st ? `${st.name} (Parent)` : 'Entire Class',
      text,
    });
    setText('');
    setTo('all');
    setToast('Diary note sent to parents');
  };

  const sent = diary.filter((d) => classList.includes(d.cls));

  return (
    <>
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Send Parent Diary Note ({t.subject})</h3>
          <form onSubmit={send}>
            <Field label="Class"><ClassPick classList={classList} cls={cls} setCls={(c) => { setCls(c); setTo('all'); }} /></Field>
            <Field label="Recipient">
              <select value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="all">All Parents in Class</option>
                {studentsOf(cls).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Message"><textarea required rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write feedback or reminder for parents..." /></Field>
            <button type="submit" className="btn">Send Note</button>
          </form>
        </Card>
        <Card>
          <h3>Sent Diary Notes ({sent.length})</h3>
          {sent.map((m) => (
            <div className="list-item" key={m.id}>
              <div className="grow"><b>{m.toLabel} · {m.cls}</b><small>{m.text}</small><br /><small>{m.date}</small></div>
            </div>
          ))}
        </Card>
      </div>
      {toast}
    </>
  );
}

function useTeacherClassList() {
  const { teacherClasses } = useErp();
  const t = useCurrentTeacher();
  return [...new Set(teacherClasses(t.id).map((m) => m.cls))];
}

export function TAttendance() {
  const { studentsOf, attendanceRecords, actions } = useErp();
  return (
    <>
      <PageHead title="Attendance" />
      <AttendanceMarker
        classList={useTeacherClassList()}
        studentsOf={studentsOf}
        attendanceRecords={attendanceRecords}
        today={TODAY}
        onSave={actions.saveAttendance}
      />
    </>
  );
}
export function THomework() {
  return (<><PageHead title="Homework" /><HomeworkPanel classList={useTeacherClassList()} /></>);
}
export function TMarks() {
  return (<><PageHead title="Marks Entry" /><MarksPanel classList={useTeacherClassList()} /></>);
}
export function TDiary() {
  return (<><PageHead title="Parent Diary" /><DiaryPanel classList={useTeacherClassList()} /></>);
}

export function TLeave() {
  const { classTeacherOf, staffLeaves, studentLeaves, actions } = useErp();
  const t = useCurrentTeacher();
  const ct = classTeacherOf(t.id);
  const [f, setF] = useState({ type: 'Casual', from: '', to: '' });
  const [toast, setToast] = useToast();

  const mine = staffLeaves.filter((l) => l.name === t.name);
  const sl = studentLeaves.filter((l) => ct.includes(l.cls));

  const apply = (e) => {
    e.preventDefault();
    if (!f.from) return setToast('Please select a start date');
    actions.applyStaffLeave({ name: t.name, type: f.type, from: f.from, to: f.to || f.from });
    setF({ type: 'Casual', from: '', to: '' });
    setToast('Leave application submitted to Principal');
  };

  const act = (id, status) => {
    actions.updateLeaveStatus('student', id, status);
    setToast(`Student leave ${status.toLowerCase()}`);
  };

  return (
    <>
      <PageHead title="Leave Management" />
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Apply for Leave</h3>
          <form onSubmit={apply}>
            <Field label="Leave Type"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['Casual', 'Medical', 'Earned'].map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="From Date"><input required type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
            <Field label="To Date"><input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            <button type="submit" className="btn">Submit Application</button>
          </form>
          <div style={{ marginTop: 14 }}>
            {mine.length === 0 && <small className="muted">No leave applications submitted yet.</small>}
            {mine.map((l) => <div className="list-item" key={l.id}><div className="grow"><b>{l.type} Leave</b><small>{l.from} to {l.to}</small></div><Badge>{l.status}</Badge></div>)}
          </div>
        </Card>
        <Card>
          <h3>Student Leave Approvals ({ct.join(', ') || 'None'})</h3>
          {ct.length === 0 && <p className="muted">Only designated Class Teachers can approve or reject student leave requests.</p>}
          {sl.map((l) => (
            <div className="list-item" key={l.id}>
              <div className="grow"><b>{l.student}</b><small>{l.from} to {l.to} · {l.reason}</small></div>
              {l.status === 'Pending' ? (
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn sm" onClick={() => act(l.id, 'Approved')}>Approve</button>
                  <button type="button" className="btn ghost sm" onClick={() => act(l.id, 'Rejected')}>Reject</button>
                </div>
              ) : <Badge>{l.status}</Badge>}
            </div>
          ))}
        </Card>
      </div>
      {toast}
    </>
  );
}

export function TTimetable() {
  const { getTeacherTimetable } = useErp();
  const t = useCurrentTeacher();
  return (
    <>
      <PageHead title="My Timetable" />
      <Card>
        <div className="tablewrap">
          <table className="tt">
            <thead><tr><th>Day</th>{periodTimes.map((x, i) => <th key={x}>P{i + 1} · {x}</th>)}</tr></thead>
            <tbody>
              {getTeacherTimetable(t.id).map((d) => (
                <tr key={d.day}>
                  <td><b>{d.day}</b></td>
                  {d.periods.map((p) => <td key={p.time}>{p.subject === 'Free' ? <small>Free</small> : <>{p.cls}<small>{p.subject}</small></>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

export function TNotices() {
  const { notices } = useErp();
  const shown = notices.filter((n) => n.audience !== 'Parents');
  return (
    <>
      <PageHead title="School Notices" />
      <Card>
        {shown.map((n) => (
          <div className="list-item" key={n.id}>
            <div className="grow"><b>{n.title}</b><small>{n.body}</small><br /><small>{n.date} · {n.audience}</small></div>
          </div>
        ))}
      </Card>
    </>
  );
}
