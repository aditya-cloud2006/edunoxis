import { useState } from 'react';
import { subjects } from '@school/shared';
import { useErp } from '@school/store';
import {
  Badge, Card, ConfirmModal, Field, Modal, PageHead, Stat, Table, downloadCsv, formatCurrency, useToast,
} from '@school/ui';

// ---------- Classes & Sections ----------
export function Classes() {
  const { allocation, teachers, studentsOf, students, teacherName, actions } = useErp();
  const [view, setView] = useState(null);
  const [stuModal, setStuModal] = useState(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', teacherId: teachers[0]?.id || 1 });
  const [toast, setToast] = useToast();

  const add = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setToast('Please enter a class name');
    actions.addClass(f);
    setOpen(false);
    setF({ name: '', teacherId: teachers[0]?.id || 1 });
    setToast('Class section created');
  };

  return (
    <>
      <PageHead title="Classes & Sections" subtitle="Manage sections, class teachers, and subject mappings">
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ Add Class / Section</button>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Total Sections" value={allocation.length} />
        <Stat label="Total Students" value={students.length} />
        <Stat label="Class Teachers" value={new Set(allocation.map((l) => l.classTeacherId)).size} />
      </div>
      <Card>
        <Table
          cols={[
            { label: 'Class', render: (r) => <b>{r.cls}</b> },
            { label: 'Class Teacher', render: (r) => teacherName(r.classTeacherId) },
            { label: 'Students', render: (r) => studentsOf(r.cls).length, numeric: true },
            { label: 'Subjects', render: (r) => r.subjects.length, numeric: true },
            {
              label: 'Actions',
              render: (r) => (
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn ghost sm" onClick={() => setView(r)}>Subject Teachers</button>
                  <button type="button" className="btn ghost sm" onClick={() => setStuModal(r.cls)}>Students</button>
                </div>
              ),
            },
          ]}
          rows={allocation.map((l) => ({ ...l, id: l.cls }))}
        />
      </Card>
      {view && (
        <Modal title={`${view.cls} · Subject Teachers`} onClose={() => setView(null)}>
          {view.subjects.map((s) => (
            <div className="list-item" key={s.subject}><span className="grow">{s.subject}</span><b>{teacherName(s.teacherId)}</b></div>
          ))}
          <div style={{ marginTop: 14 }}><button type="button" className="btn" onClick={() => setView(null)}>Close</button></div>
        </Modal>
      )}
      {stuModal && (
        <Modal title={`${stuModal} · Enrolled Students`} onClose={() => setStuModal(null)}>
          {studentsOf(stuModal).length === 0 ? (
            <p className="muted">No students enrolled in this section yet.</p>
          ) : (
            studentsOf(stuModal).map((s) => (
              <div className="list-item" key={s.id}>
                <span className="grow">Roll {s.roll} · <b>{s.name}</b></span>
                <small>{s.phone}</small>
              </div>
            ))
          )}
        </Modal>
      )}
      {open && (
        <Modal title="Add Class / Section" onClose={() => setOpen(false)}>
          <form onSubmit={add}>
            <Field label="Class & Section Name (e.g. Class 9-B)"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Assign Class Teacher">
              <select value={f.teacherId} onChange={(e) => setF({ ...f, teacherId: e.target.value })}>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>)}
              </select>
            </Field>
            <div className="row"><button type="submit" className="btn">Create Class</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

// ---------- Subject & Teacher Allocation ----------
export function Allocation() {
  const { classes, allocation, teachers, actions } = useErp();
  const [cls, setCls] = useState(classes[0]);
  const [toast, setToast] = useToast();
  const row = allocation.find((d) => d.cls === cls) || allocation[0];

  const change = (subject, id) => {
    const nextSubjects = row.subjects.map((s) => (s.subject === subject ? { ...s, teacherId: Number(id) } : s));
    actions.updateAllocation(row.cls, { subjects: nextSubjects });
  };
  const setClassTeacher = (id) => actions.updateAllocation(row.cls, { classTeacherId: Number(id) });

  return (
    <>
      <PageHead title="Subject & Teacher Allocation" subtitle="Changes automatically sync with Timetables and Teacher Portals">
        <select className="fit" value={row.cls} onChange={(e) => setCls(e.target.value)}>{classes.map((c) => <option key={c}>{c}</option>)}</select>
        <button type="button" className="btn" onClick={() => setToast('Allocation and timetables synced')}>Save Allocation</button>
      </PageHead>
      <Card>
        <Field label="Class Teacher (manages attendance, leaves, and class overview)">
          <select value={row.classTeacherId} onChange={(e) => setClassTeacher(e.target.value)}>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Table
          pageSize={0}
          cols={[
            { label: 'Subject', render: (r) => <b>{r.subject}</b> },
            {
              label: 'Assigned Teacher',
              render: (r) => (
                <select value={r.teacherId} onChange={(e) => change(r.subject, e.target.value)}>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>)}
                </select>
              ),
            },
          ]}
          rows={row.subjects.map((s) => ({ ...s, id: s.subject }))}
        />
      </Card>
      {toast}
    </>
  );
}

// ---------- Staff & Logins ----------
export function StaffPage() {
  const { staff, teacherClasses, classTeacherOf, actions } = useErp();
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [cred, setCred] = useState(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', role: 'Teacher', subject: subjects[0], phone: '' });
  const [toast, setToast] = useToast();

  const filtered = staff.filter(
    (s) =>
      (roleFilter === 'All' || s.role === roleFilter) &&
      (s.name + s.username + s.subject).toLowerCase().includes(q.toLowerCase())
  );

  const add = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setToast('Staff name is required');
    const row = actions.addStaff(f);
    setOpen(false);
    setF({ name: '', role: 'Teacher', subject: subjects[0], phone: '' });
    if (row) setCred(row);
    setToast('Staff member added with login credentials');
  };

  return (
    <>
      <PageHead title="Staff & Logins" subtitle="Manage teaching and administrative staff credentials">
        <input className="search" placeholder="Search name or login ID" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="fit" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="All">All Roles</option>
          {['Teacher', 'Principal', 'Accountant', 'Librarian', 'Office Clerk', 'Driver'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ Add Staff</button>
      </PageHead>
      <Card>
        <p className="muted" style={{ marginTop: 0 }}>Each teacher receives dedicated login credentials scoped strictly to their assigned classes.</p>
        <Table
          cols={[
            { label: 'Name', render: (r) => <b>{r.name}</b> },
            { label: 'Role', key: 'role' },
            { label: 'Subject', key: 'subject' },
            { label: 'Classes', render: (r) => (r.role === 'Teacher' ? teacherClasses(r.id).length : '-'), numeric: true },
            { label: 'Class Teacher Of', render: (r) => (r.role === 'Teacher' ? classTeacherOf(r.id).join(', ') || '-' : '-') },
            { label: 'Login ID', key: 'username' },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            {
              label: 'Actions',
              render: (r) => (
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn ghost sm" onClick={() => setCred(r)}>Credentials</button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => {
                      const next = r.status === 'Active' ? 'On Leave' : 'Active';
                      actions.updateStaff(r.id, { status: next });
                      setToast(`${r.name} marked ${next}`);
                    }}
                  >
                    {r.status === 'Active' ? 'Set Leave' : 'Set Active'}
                  </button>
                </div>
              ),
            },
          ]}
          rows={filtered}
        />
      </Card>
      {cred && (
        <Modal title="Staff Login Credentials" onClose={() => setCred(null)}>
          <p><b>{cred.name}</b> · {cred.role}</p>
          <div className="list-item"><small className="grow">Login ID</small><b>{cred.username}</b></div>
          <div className="list-item"><small className="grow">Password</small><b>{cred.password}</b></div>
          <p><small className="muted">Staff members are prompted to change temporary passwords on first sign-in.</small></p>
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                const pw = actions.resetStaffPassword(cred.id);
                setCred({ ...cred, password: pw });
                setToast(`Password reset to ${pw}`);
              }}
            >
              Reset Password
            </button>
            <button type="button" className="btn ghost" onClick={() => setCred(null)}>Close</button>
          </div>
        </Modal>
      )}
      {open && (
        <Modal title="Add Staff Member" onClose={() => setOpen(false)}>
          <form onSubmit={add}>
            <Field label="Full Name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Role">
              <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                {['Teacher', 'Accountant', 'Librarian', 'Office Clerk', 'Driver'].map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            {f.role === 'Teacher' && (
              <Field label="Primary Subject"><select value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{subjects.map((s) => <option key={s}>{s}</option>)}</select></Field>
            )}
            <Field label="Phone"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <div className="row"><button type="submit" className="btn">Create Staff & Login</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

// ---------- Assignments ----------
export function Assignments() {
  const { assignments, classes, teacherName, studentsOf, actions } = useErp();
  const [cls, setCls] = useState('All');
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(null);
  const [f, setF] = useState({ title: '', subject: subjects[0], cls: classes[0], due: '' });
  const [toast, setToast] = useToast();

  const filtered = assignments.filter((a) => cls === 'All' || a.cls === cls);

  const add = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setToast('Assignment title is required');
    actions.addAssignment(f);
    setOpen(false);
    setF({ title: '', subject: subjects[0], cls: classes[0], due: '' });
    setToast('Assignment published to students and parents');
  };

  return (
    <>
      <PageHead title="Assignments" subtitle="Track homework distribution and student submission rates">
        <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="All">All Classes</option>
          {classes.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ New Assignment</button>
      </PageHead>
      <Card>
        <Table
          cols={[
            { label: 'Title', render: (r) => <b>{r.title}</b> },
            { label: 'Subject', key: 'subject' },
            { label: 'Class', key: 'cls' },
            { label: 'Teacher', render: (r) => teacherName(r.teacherId) },
            { label: 'Due Date', key: 'due' },
            {
              label: 'Submissions',
              render: (r) => (
                <div style={{ minWidth: 110 }}>
                  <small>{r.submitted}/{r.total}</small>
                  <div className="progress"><i style={{ width: `${r.total ? (r.submitted / r.total) * 100 : 0}%` }} /></div>
                </div>
              ),
            },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            { label: '', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setView(r)}>Submissions</button> },
          ]}
          rows={filtered}
        />
      </Card>
      {open && (
        <Modal title="Create Assignment" onClose={() => setOpen(false)}>
          <form onSubmit={add}>
            <Field label="Title"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Subject"><select value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{subjects.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Class"><select value={f.cls} onChange={(e) => setF({ ...f, cls: e.target.value })}>{classes.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Due Date"><input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
            <div className="row"><button type="submit" className="btn">Publish</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {view && (
        <Modal title={`${view.title} · ${view.cls}`} onClose={() => setView(null)}>
          <p className="muted" style={{ marginTop: 0 }}>{view.subject} · {view.submitted}/{view.total} submitted</p>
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

// ---------- Notices ----------
export function Notices() {
  const { notices, actions } = useErp();
  const [f, setF] = useState({ title: '', body: '', audience: 'All' });
  const [filter, setFilter] = useState('AllFilter');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [toast, setToast] = useToast();

  const post = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setToast('Notice title is required');
    actions.addNotice(f);
    setF({ title: '', body: '', audience: 'All' });
    setToast('Notice published to selected audience');
  };

  const shown = notices.filter((n) => filter === 'AllFilter' || n.audience === filter);

  return (
    <>
      <PageHead title="Notice Board" subtitle="Broadcast announcements to parents, students, and staff">
        <select className="fit" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="AllFilter">All Audiences</option>
          <option value="All">All</option>
          <option value="Parents">Parents</option>
          <option value="Staff">Staff</option>
        </select>
      </PageHead>
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Publish New Notice</h3>
          <form onSubmit={post}>
            <Field label="Title"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Message"><textarea rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
            <Field label="Target Audience">
              <select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}><option>All</option><option>Parents</option><option>Staff</option></select>
            </Field>
            <button type="submit" className="btn">Publish Notice</button>
          </form>
        </Card>
        <Card>
          <h3>Published Notices ({shown.length})</h3>
          {shown.map((n) => (
            <div className="list-item" key={n.id}>
              <div className="grow">
                <b>{n.title}</b>
                <small>{n.body}</small><br />
                <small>{n.date} · {n.audience}</small>
              </div>
              <button type="button" className="btn ghost sm" onClick={() => setConfirmDelete(n)}>Delete</button>
            </div>
          ))}
        </Card>
      </div>
      {confirmDelete && (
        <ConfirmModal
          title="Delete Notice"
          message={`Delete "${confirmDelete.title}"? This removes it from Teacher and Parent portals.`}
          confirmLabel="Delete"
          onConfirm={() => {
            actions.deleteNotice(confirmDelete.id);
            setConfirmDelete(null);
            setToast('Notice deleted');
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
      {toast}
    </>
  );
}

// ---------- Leaves ----------
export function Leaves() {
  const { studentLeaves, staffLeaves, actions } = useErp();
  const [tab, setTab] = useState('staff');
  const [status, setStatus] = useState('All');
  const [toast, setToast] = useToast();

  const act = (kind, id, nextStatus) => {
    actions.updateLeaveStatus(kind, id, nextStatus);
    setToast(`Leave request ${nextStatus.toLowerCase()}`);
  };

  const buttons = (kind) => (r) =>
    r.status === 'Pending' ? (
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn sm" onClick={() => act(kind, r.id, 'Approved')}>Approve</button>
        <button type="button" className="btn ghost sm" onClick={() => act(kind, r.id, 'Rejected')}>Reject</button>
      </div>
    ) : null;

  const staffRows = staffLeaves.filter((l) => status === 'All' || l.status === status);
  const studentRows = studentLeaves.filter((l) => status === 'All' || l.status === status);

  return (
    <>
      <PageHead title="Leave Requests" subtitle="Review and approve staff and student leave applications">
        <select className="fit" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="All">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </PageHead>
      <div className="pills" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button type="button" className={`btn sm ${tab === 'staff' ? '' : 'ghost'}`} onClick={() => setTab('staff')}>
          Staff Leaves ({staffLeaves.filter((l) => l.status === 'Pending').length} pending)
        </button>
        <button type="button" className={`btn sm ${tab === 'student' ? '' : 'ghost'}`} onClick={() => setTab('student')}>
          Student Leaves ({studentLeaves.filter((l) => l.status === 'Pending').length} pending)
        </button>
      </div>
      <Card>
        {tab === 'staff' ? (
          <Table
            cols={[
              { label: 'Name', key: 'name' }, { label: 'Leave Type', key: 'type' }, { label: 'From', key: 'from' }, { label: 'To', key: 'to' },
              { label: 'Status', render: (r) => <Badge>{r.status}</Badge> }, { label: '', render: buttons('staff') },
            ]}
            rows={staffRows}
          />
        ) : (
          <Table
            cols={[
              { label: 'Student', key: 'student' }, { label: 'Class', key: 'cls' }, { label: 'From', key: 'from' }, { label: 'To', key: 'to' }, { label: 'Reason', key: 'reason' },
              { label: 'Status', render: (r) => <Badge>{r.status}</Badge> }, { label: '', render: buttons('student') },
            ]}
            rows={studentRows}
          />
        )}
      </Card>
      {toast}
    </>
  );
}

// ---------- Events ----------
export function Events() {
  const { events, actions } = useErp();
  const [f, setF] = useState({ title: '', date: '', type: 'Event' });
  const [typeFilter, setTypeFilter] = useState('All');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [toast, setToast] = useToast();

  const add = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setToast('Event title is required');
    actions.addEvent(f);
    setF({ title: '', date: '', type: 'Event' });
    setToast('Event added to academic calendar');
  };

  const rows = events.filter((e) => typeFilter === 'All' || e.type === typeFilter);

  return (
    <>
      <PageHead title="Events & Holiday Calendar" subtitle="Manage school events, examinations, PTMs, and holidays">
        <select className="fit" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="All">All Types</option>
          {['Event', 'Holiday', 'Exam', 'PTM'].map((t) => <option key={t}>{t}</option>)}
        </select>
      </PageHead>
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Add Calendar Event</h3>
          <form onSubmit={add}>
            <Field label="Event Title"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Date"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Category"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['Event', 'Holiday', 'Exam', 'PTM'].map((t) => <option key={t}>{t}</option>)}</select></Field>
            <button type="submit" className="btn">Add Event</button>
          </form>
        </Card>
        <Card>
          <Table
            cols={[
              { label: 'Date', key: 'date' },
              { label: 'Event', key: 'title' },
              { label: 'Type', render: (r) => <span className="badge">{r.type}</span> },
              { label: '', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setConfirmDelete(r)}>Delete</button> },
            ]}
            rows={rows}
          />
        </Card>
      </div>
      {confirmDelete && (
        <ConfirmModal
          title="Delete Event"
          message={`Remove "${confirmDelete.title}" from the calendar?`}
          confirmLabel="Delete"
          onConfirm={() => {
            actions.deleteEvent(confirmDelete.id);
            setConfirmDelete(null);
            setToast('Event removed');
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
      {toast}
    </>
  );
}

// ---------- Transport ----------
export function Transport() {
  const { routes, actions } = useErp();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [f, setF] = useState({ name: '', bus: '', driver: '', phone: '', pickup: '07:15', drop: '14:40', stops: '', students: 20 });
  const [toast, setToast] = useToast();

  const add = (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.bus.trim()) return setToast('Route name and Bus number are required');
    actions.addRoute(f);
    setOpen(false);
    setF({ name: '', bus: '', driver: '', phone: '', pickup: '07:15', drop: '14:40', stops: '', students: 20 });
    setToast('Transport route added');
  };

  return (
    <>
      <PageHead title="Transport Management" subtitle="Configure bus routes, drivers, timings, and stops">
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ Add Route</button>
      </PageHead>
      <Card>
        <Table
          cols={[
            { label: 'Route', render: (r) => <b>{r.name}</b> },
            { label: 'Bus No.', key: 'bus' },
            { label: 'Driver', key: 'driver' },
            { label: 'Phone', key: 'phone', numeric: true },
            { label: 'Pickup', key: 'pickup', numeric: true },
            { label: 'Drop', key: 'drop', numeric: true },
            { label: 'Students', key: 'students', numeric: true },
            { label: 'Stops', render: (r) => r.stops.join(' → ') },
            { label: '', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setConfirmDelete(r)}>Delete</button> },
          ]}
          rows={routes}
        />
      </Card>
      {open && (
        <Modal title="Add Bus Route" onClose={() => setOpen(false)}>
          <form onSubmit={add}>
            <Field label="Route Name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Route 4 · MP Nagar" /></Field>
            <Field label="Bus Registration No."><input required value={f.bus} onChange={(e) => setF({ ...f, bus: e.target.value })} placeholder="MP04 GH 4321" /></Field>
            <Field label="Driver Name"><input value={f.driver} onChange={(e) => setF({ ...f, driver: e.target.value })} /></Field>
            <Field label="Driver Phone"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <div className="row">
              <div className="grow"><Field label="Pickup Time"><input value={f.pickup} onChange={(e) => setF({ ...f, pickup: e.target.value })} /></Field></div>
              <div className="grow"><Field label="Drop Time"><input value={f.drop} onChange={(e) => setF({ ...f, drop: e.target.value })} /></Field></div>
            </div>
            <Field label="Stops (comma separated)"><input value={f.stops} onChange={(e) => setF({ ...f, stops: e.target.value })} placeholder="MP Nagar, Habibganj, School" /></Field>
            <Field label="Assigned Students"><input type="number" min="0" value={f.students} onChange={(e) => setF({ ...f, students: e.target.value })} /></Field>
            <div className="row"><button type="submit" className="btn">Save Route</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {confirmDelete && (
        <ConfirmModal
          title="Delete Route"
          message={`Remove "${confirmDelete.name}" (${confirmDelete.bus})?`}
          confirmLabel="Delete"
          onConfirm={() => {
            actions.deleteRoute(confirmDelete.id);
            setConfirmDelete(null);
            setToast('Transport route deleted');
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
      {toast}
    </>
  );
}

// ---------- Library ----------
export function Library() {
  const { libraryIssues, libraryCatalog, students, actions } = useErp();
  const [tab, setTab] = useState('issues');
  const [q, setQ] = useState('');
  const [f, setF] = useState({ studentName: students[0]?.name || '', bookTitle: libraryCatalog[0]?.title || '' });
  const [bookForm, setBookForm] = useState({ title: '', author: '', category: 'Literature', copies: 3 });
  const [toast, setToast] = useToast();

  const issue = (e) => {
    e.preventDefault();
    if (!f.bookTitle.trim()) return setToast('Select a book');
    actions.issueBook(f);
    setToast('Book issued to student');
  };

  const addCatalogBook = (e) => {
    e.preventDefault();
    if (!bookForm.title.trim()) return setToast('Book title is required');
    actions.addBookToCatalog(bookForm);
    setBookForm({ title: '', author: '', category: 'Literature', copies: 3 });
    setToast('Book added to library catalog');
  };

  const filteredIssues = libraryIssues.filter((l) => (l.student + l.book + l.status).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHead title="Library" subtitle="Issue books, track returns, and manage catalog inventory">
        <input className="search" placeholder="Search student or book" value={q} onChange={(e) => setQ(e.target.value)} />
      </PageHead>
      <div className="pills" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button type="button" className={`btn sm ${tab === 'issues' ? '' : 'ghost'}`} onClick={() => setTab('issues')}>Issue & Return</button>
        <button type="button" className={`btn sm ${tab === 'catalog' ? '' : 'ghost'}`} onClick={() => setTab('catalog')}>Book Catalog ({libraryCatalog.length})</button>
      </div>

      {tab === 'issues' ? (
        <>
          <div className="grid g2">
            <Card>
              <h3 style={{ marginBottom: 12 }}>Issue a Book</h3>
              <form onSubmit={issue}>
                <Field label="Student">
                  <select value={f.studentName} onChange={(e) => setF({ ...f, studentName: e.target.value })}>
                    {students.map((s) => <option key={s.id} value={s.name}>{s.name} ({s.cls})</option>)}
                  </select>
                </Field>
                <Field label="Book Title">
                  <select value={f.bookTitle} onChange={(e) => setF({ ...f, bookTitle: e.target.value })}>
                    {libraryCatalog.map((b) => <option key={b.id} value={b.title}>{b.title} ({b.available} available)</option>)}
                  </select>
                </Field>
                <button type="submit" className="btn">Issue Book</button>
              </form>
            </Card>
            <Card>
              <div className="grid g4">
                <Stat label="Issued" value={libraryIssues.filter((l) => l.status === 'Issued').length} />
                <Stat label="Overdue" value={libraryIssues.filter((l) => l.status === 'Overdue').length} red />
                <Stat label="Returned" value={libraryIssues.filter((l) => l.status === 'Returned').length} />
              </div>
            </Card>
          </div>
          <Card style={{ marginTop: 14 }}>
            <Table
              cols={[
                { label: 'Student', key: 'student' }, { label: 'Class', key: 'cls' }, { label: 'Book', key: 'book' },
                { label: 'Issued On', key: 'issued' }, { label: 'Due Date', key: 'due' },
                { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                { label: '', render: (r) => (r.status === 'Returned' ? null : <button type="button" className="btn ghost sm" onClick={() => { actions.returnBook(r.id); setToast('Book marked returned'); }}>Mark Returned</button>) },
              ]}
              rows={filteredIssues}
            />
          </Card>
        </>
      ) : (
        <div className="grid g2">
          <Card>
            <h3 style={{ marginBottom: 12 }}>Add Book to Catalog</h3>
            <form onSubmit={addCatalogBook}>
              <Field label="Title"><input required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} /></Field>
              <Field label="Author"><input value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} /></Field>
              <Field label="Category"><input value={bookForm.category} onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })} /></Field>
              <Field label="Total Copies"><input type="number" min="1" value={bookForm.copies} onChange={(e) => setBookForm({ ...bookForm, copies: e.target.value })} /></Field>
              <button type="submit" className="btn">Add Book</button>
            </form>
          </Card>
          <Card>
            <Table
              cols={[
                { label: 'Title', render: (r) => <b>{r.title}</b> },
                { label: 'Author', key: 'author' },
                { label: 'Category', key: 'category' },
                { label: 'Available', render: (r) => `${r.available}/${r.copies}`, numeric: true },
              ]}
              rows={libraryCatalog}
            />
          </Card>
        </div>
      )}
      {toast}
    </>
  );
}

// ---------- Help Desk / Messages ----------
export function Messages() {
  const { helpdesk, actions } = useErp();
  const [filter, setFilter] = useState('All');
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [toast, setToast] = useToast();

  const shown = helpdesk.filter((m) => filter === 'All' || m.status === filter);

  const sendReply = (e) => {
    e.preventDefault();
    if (!replyText.trim()) return setToast('Please enter a response message');
    actions.replyHelpdeskTicket(replyTarget.id, replyText);
    setReplyTarget(null);
    setReplyText('');
    setToast('Response sent and ticket resolved');
  };

  return (
    <>
      <PageHead title="Help Desk & Support" subtitle="Respond to parent and teacher inquiries">
        <select className="fit" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="All">All Tickets</option>
          <option value="Open">Open</option>
          <option value="Resolved">Resolved</option>
        </select>
      </PageHead>
      <div className="grid g2">
        {shown.map((m) => (
          <Card key={m.id}>
            <div className="row"><b className="grow">{m.subject}</b><Badge>{m.status}</Badge></div>
            <p style={{ margin: '8px 0' }}>{m.text}</p>
            <small>{m.from} · {m.date}</small>
            {m.reply && (
              <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: 'var(--panel2)' }}>
                <small><b>Official Response:</b> {m.reply}</small>
              </div>
            )}
            {m.status === 'Open' && (
              <div style={{ marginTop: 10 }}>
                <button type="button" className="btn sm" onClick={() => { setReplyTarget(m); setReplyText(''); }}>Reply & Resolve</button>
              </div>
            )}
          </Card>
        ))}
      </div>
      {replyTarget && (
        <Modal title={`Reply: ${replyTarget.subject}`} onClose={() => setReplyTarget(null)}>
          <form onSubmit={sendReply}>
            <p className="muted" style={{ marginTop: 0 }}>{replyTarget.text}</p>
            <Field label="Official Response (visible in Parent App)">
              <textarea required rows={4} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write resolution details..." />
            </Field>
            <div className="row"><button type="submit" className="btn">Send & Resolve</button><button type="button" className="btn ghost" onClick={() => setReplyTarget(null)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

// ---------- Reports ----------
export function Reports() {
  const { classes, students, fees, examResults, teachers, teacherClasses, studentsOf } = useErp();
  const [preview, setPreview] = useState(null);
  const [toast, setToast] = useToast();

  const datasets = {
    attendance: {
      title: 'Class-wise Attendance Report',
      headers: ['Class', 'Students', 'Avg Attendance %'],
      rows: classes.map((c) => {
        const list = studentsOf(c);
        const avg = list.length ? Math.round(list.reduce((a, s) => a + s.attendance, 0) / list.length) : 0;
        return [c, list.length, `${avg}%`];
      }),
    },
    fees: {
      title: 'Fee Collection Report',
      headers: ['Class', 'Students', 'Total Fee', 'Collected', 'Pending'],
      rows: classes.map((c) => {
        const list = fees.filter((f) => f.cls === c);
        const tot = list.reduce((a, f) => a + f.total, 0);
        const col = list.reduce((a, f) => a + f.paid, 0);
        return [c, list.length, formatCurrency(tot), formatCurrency(col), formatCurrency(tot - col)];
      }),
    },
    defaulters: {
      title: 'Fee Defaulters List',
      headers: ['Student', 'Class', 'Month', 'Pending Amount', 'Status'],
      rows: fees
        .filter((f) => f.status !== 'Paid')
        .map((f) => [f.student, f.cls, f.month, formatCurrency(f.total - f.paid), f.status]),
    },
    results: {
      title: 'Result Analysis (Half Yearly)',
      headers: ['Class', 'Students', 'Average %', 'Highest %'],
      rows: classes.map((c) => {
        const list = (examResults['Half Yearly'] || []).filter((r) => r.cls === c);
        const avg = list.length ? Math.round(list.reduce((a, r) => a + r.pct, 0) / list.length) : 0;
        const max = list.length ? Math.max(...list.map((r) => r.pct)) : 0;
        return [c, list.length, `${avg}%`, `${max}%`];
      }),
    },
    strength: {
      title: 'Student Strength Summary',
      headers: ['Class', 'Total Students'],
      rows: classes.map((c) => [c, students.filter((s) => s.cls === c).length]),
    },
    workload: {
      title: 'Teacher Workload Summary',
      headers: ['Teacher', 'Subject', 'Assigned Classes'],
      rows: teachers.map((t) => [t.name, t.subject, teacherClasses(t.id).length]),
    },
  };

  const items = [
    ['attendance', 'Class-wise Attendance Report', 'Average attendance percentage across all sections'],
    ['fees', 'Fee Collection Report', 'Class-wise billed, collected, and outstanding totals'],
    ['defaulters', 'Fee Defaulter List', 'Students with pending or overdue fee balances'],
    ['results', 'Exam Result Analysis', 'Class-wise average and highest percentage scores'],
    ['strength', 'Student Strength', 'Total enrollment distribution across classes and sections'],
    ['workload', 'Teacher Workload', 'Number of classes assigned per faculty member'],
  ];

  return (
    <>
      <PageHead title="Reports & Exports" subtitle="Download Excel-compatible CSV exports or print PDF summaries" />
      <div className="grid g3">
        {items.map(([key, title, desc]) => {
          const ds = datasets[key];
          return (
            <Card key={key}>
              <h3>{title}</h3>
              <p className="muted">{desc}</p>
              <div className="row">
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    downloadCsv(`${key}-report.csv`, ds.headers, ds.rows);
                    setToast(`${title} CSV downloaded`);
                  }}
                >
                  Excel (CSV)
                </button>
                <button type="button" className="btn ghost sm" onClick={() => setPreview(ds)}>Preview / PDF</button>
              </div>
            </Card>
          );
        })}
      </div>

      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)} wide>
          <Table
            pageSize={25}
            cols={preview.headers.map((h, i) => ({ label: h, render: (r) => r[i] }))}
            rows={preview.rows.map((r, idx) => ({ ...r, id: idx }))}
          />
          <div className="row no-print" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button type="button" className="btn ghost" onClick={() => setPreview(null)}>Close</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}
