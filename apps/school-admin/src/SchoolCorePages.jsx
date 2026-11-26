import { useState } from 'react';
import {
  AttendanceMarker,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Modal,
  OneTimeSecretBanner,
  PageHead,
  PaginationBar,
  Stat,
  Table,
  formatCurrency,
  useToast,
} from '@school/ui';
import { TODAY, usePortalAuth } from '@school/store';
import {
  useSchoolAttendanceRecords,
  useSchoolAttendanceSummary,
  useSchoolClasses,
  useSchoolDashboard,
  useSchoolFeePayments,
  useSchoolFees,
  useSchoolMutations,
  useSchoolRoutes,
  useSchoolStaff,
  useSchoolStudents,
  useSchoolTeachers,
  useSchoolTimetable,
} from './SchoolStore.jsx';

export function Dashboard() {
  const { user, school } = usePortalAuth();
  const { data, isLoading, error, refetch } = useSchoolDashboard();
  if (isLoading) return <LoadingState label="Loading campus dashboard…" rows={5} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const s = data?.stats || {};
  const notices = data?.notices || [];
  const canSeeMoney = user?.role === 'PRINCIPAL' || user?.role === 'ACCOUNTANT';

  return (
    <>
      <PageHead title={school?.name || 'School Dashboard'} subtitle={`${school?.city || ''} · Today (${TODAY})`} />
      <div className="kpis">
        <Stat label="Active Students" value={s.studentCount ?? 0} hint="Enrolled in campus" />
        <Stat label="Today Attendance" value={`${s.attendancePct ?? 0}%`} hint={`${s.markedClasses ?? 0}/${s.totalClasses ?? 0} classes marked`} />
        {canSeeMoney && <Stat label="Fees Collected" value={formatCurrency(s.collected ?? 0)} hint="Total receipts" />}
        {canSeeMoney && <Stat label="Pending Dues" value={formatCurrency(s.pending ?? 0)} red hint="Unpaid + overdue" />}
        <Stat label="Pending Leaves" value={s.pendingLeaves ?? 0} hint={`${s.openTickets ?? 0} open helpdesk tickets`} />
        <Stat label="Overdue Books" value={s.overdueBooks ?? 0} hint="Library returns pending" />
      </div>

      <Card>
        <h3 style={{ margin: '0 0 12px' }}>Latest Notices</h3>
        {!notices.length ? (
          <p className="muted">No notices published yet.</p>
        ) : (
          notices.map((n) => (
            <div className="list-item" key={n.id}>
              <div className="grow">
                <b>{n.title}</b>
                <small className="muted">{String(n.body || '').slice(0, 140)}</small>
              </div>
              <Badge>{n.audience}</Badge>
            </div>
          ))
        )}
      </Card>
    </>
  );
}

export function Students() {
  const { user } = usePortalAuth();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [classId, setClassId] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [inUsePrompt, setInUsePrompt] = useState(null);
  const [form, setForm] = useState({ name: '', classId: '', guardianName: '', guardianPhone: '', routeId: '' });

  const canWrite = user?.role === 'PRINCIPAL' || user?.role === 'CLERK';
  const isPrincipal = user?.role === 'PRINCIPAL';
  const { data: classesData } = useSchoolClasses(true);
  const { data: routesData } = useSchoolRoutes(canWrite);
  const { data, isLoading, error, refetch } = useSchoolStudents({ page, q, classId, includeInactive });
  const { createStudent, updateStudent, deleteStudent } = useSchoolMutations();

  const classes = classesData?.classes || [];
  const routes = routesData?.routes || [];
  const students = data?.students || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name.trim(),
        classId: form.classId || classes[0]?.id,
        guardianName: form.guardianName.trim(),
        guardianPhone: form.guardianPhone.trim(),
        ...(form.routeId ? { routeId: form.routeId } : {}),
      };
      const res = await createStudent.mutateAsync(payload);
      setOpenAdd(false);
      setForm({ name: '', classId: classes[0]?.id || '', guardianName: '', guardianPhone: '', routeId: '' });
      show(`Admitted ${res.student.name} (${res.student.admNo})`);
    } catch (err) {
      show(err?.message || 'Could not admit student');
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await updateStudent.mutateAsync({
        id: editing.id,
        name: editing.name.trim(),
        classId: editing.classId,
        roll: Number(editing.roll),
        guardianName: editing.guardianName.trim(),
        guardianPhone: editing.guardianPhone.trim(),
        routeId: editing.routeId || null,
      });
      setEditing(null);
      show('Student updated');
    } catch (err) {
      show(err?.message || 'Update failed');
    }
  };

  const handleDelete = async (stu) => {
    try {
      await deleteStudent.mutateAsync(stu.id);
      show(`Removed ${stu.name}`);
    } catch (err) {
      if (err?.code === 'IN_USE') {
        setInUsePrompt(stu);
      } else {
        show(err?.message || 'Delete failed');
      }
    }
  };

  const handleToggleActive = async (stu, nextActive) => {
    try {
      await updateStudent.mutateAsync({ id: stu.id, isActive: nextActive });
      setInUsePrompt(null);
      show(nextActive ? `${stu.name} reactivated` : `${stu.name} deactivated`);
    } catch (err) {
      show(err?.message || 'Action failed');
    }
  };

  return (
    <>
      <PageHead title="Students Directory" subtitle="Enrollments, roll numbers, guardian links, and status">
        {canWrite && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setForm({ name: '', classId: classes[0]?.id || '', guardianName: '', guardianPhone: '', routeId: '' });
              setOpenAdd(true);
            }}
          >
            + Admit Student
          </button>
        )}
      </PageHead>

      <Card style={{ marginBottom: 14 }}>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(qInput.trim());
          }}
          style={{ gap: 10, flexWrap: 'wrap' }}
        >
          <input className="search" placeholder="Search name, Adm No or phone…" value={qInput} onChange={(e) => setQInput(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
          <select value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }}>
            <option value="">All Classes</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label className="row" style={{ gap: 6, fontSize: 13 }}>
            <input type="checkbox" checked={includeInactive} onChange={(e) => { setIncludeInactive(e.target.checked); setPage(1); }} style={{ width: 'auto' }} />
            Show Inactive
          </label>
          <button type="submit" className="btn ghost">Search</button>
        </form>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading students…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !students.length ? (
        <EmptyState title="No students found" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'admNo', label: 'Adm No' },
              { key: 'name', label: 'Name' },
              { key: 'cls', label: 'Class', render: (r) => r.cls?.name || '—' },
              { key: 'roll', label: 'Roll' },
              { key: 'guardianName', label: 'Guardian' },
              { key: 'guardianPhone', label: 'Phone' },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.isActive ? 'ACTIVE' : 'INACTIVE'}</Badge> },
              ...(canWrite
                ? [
                    {
                      key: 'act',
                      label: 'Actions',
                      render: (r) => (
                        <div className="row" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => setEditing({ ...r, classId: r.cls?.id || r.classId, routeId: r.route?.id || r.routeId || '' })}
                          >
                            Edit
                          </button>
                          <button type="button" className="btn ghost sm" onClick={() => handleToggleActive(r, !r.isActive)}>
                            {r.isActive ? 'Deactivate' : 'Reactivate'}
                          </button>
                          {isPrincipal && (
                            <button type="button" className="btn ghost sm" onClick={() => handleDelete(r)}>
                              Delete
                            </button>
                          )}
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
            rows={students}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}

      {openAdd && (
        <Modal title="Admit New Student" onClose={() => setOpenAdd(false)}>
          <form onSubmit={handleCreate}>
            <Field label="Student Name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Class">
              <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Guardian Name"><input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} required /></Field>
            <Field label="Guardian Mobile (10 digits)"><input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} required /></Field>
            <Field label="Transport Route (optional)">
              <select value={form.routeId} onChange={(e) => setForm({ ...form, routeId: e.target.value })}>
                <option value="">None / Self</option>
                {routes.map((rt) => <option key={rt.id} value={rt.id}>{rt.name} ({rt.busNumber})</option>)}
              </select>
            </Field>
            <button type="submit" className="btn" disabled={createStudent.isPending} style={{ width: '100%' }}>
              {createStudent.isPending ? 'Saving…' : 'Confirm Admission'}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name} (${editing.admNo})`} onClose={() => setEditing(null)}>
          <form onSubmit={handleUpdate}>
            <Field label="Name"><input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required /></Field>
            <Field label="Class">
              <select value={editing.classId} onChange={(e) => setEditing({ ...editing, classId: e.target.value })} required>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Roll Number"><input type="number" min={1} value={editing.roll} onChange={(e) => setEditing({ ...editing, roll: e.target.value })} required /></Field>
            <Field label="Guardian Name"><input value={editing.guardianName} onChange={(e) => setEditing({ ...editing, guardianName: e.target.value })} required /></Field>
            <Field label="Guardian Phone"><input value={editing.guardianPhone} onChange={(e) => setEditing({ ...editing, guardianPhone: e.target.value })} required /></Field>
            <Field label="Transport Route">
              <select value={editing.routeId} onChange={(e) => setEditing({ ...editing, routeId: e.target.value })}>
                <option value="">None</option>
                {routes.map((rt) => <option key={rt.id} value={rt.id}>{rt.name}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn" disabled={updateStudent.isPending} style={{ width: '100%' }}>
              Save Changes
            </button>
          </form>
        </Modal>
      )}

      {inUsePrompt && (
        <Modal title="Cannot Delete Student With Financial History" onClose={() => setInUsePrompt(null)}>
          <p className="muted" style={{ marginTop: 0 }}>
            <strong>{inUsePrompt.name}</strong> ({inUsePrompt.admNo}) has historical fee payments or invoices and cannot be deleted for audit compliance.
            Deactivate instead? This revokes parent portal access immediately while keeping records intact.
          </p>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn ghost" onClick={() => setInUsePrompt(null)}>Cancel</button>
            <button type="button" className="btn" onClick={() => handleToggleActive(inUsePrompt, false)}>Deactivate Student</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Staff() {
  const { user, school } = usePortalAuth();
  const [toast, show] = useToast();
  const [openAdd, setOpenAdd] = useState(false);
  const [secretBanner, setSecretBanner] = useState(null);
  const [form, setForm] = useState({ name: '', role: 'TEACHER', subject: 'Maths', phone: '', email: '' });

  const isPrincipal = user?.role === 'PRINCIPAL';
  const { data, isLoading, error, refetch } = useSchoolStaff(isPrincipal);
  const { createStaff, resetStaffPassword, setStaffStatus } = useSchoolMutations();

  if (!isPrincipal) {
    return <ErrorState title="Principal Access Required" error={{ status: 403, code: 'FORBIDDEN', message: 'Only the Principal can manage staff credentials.' }} />;
  }

  const staff = data?.staff || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await createStaff.mutateAsync({
        name: form.name.trim(),
        role: form.role,
        ...(form.role === 'TEACHER' && form.subject.trim() ? { subject: form.subject.trim() } : {}),
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        ...(form.email.trim() ? { email: form.email.trim() } : {}),
      });
      setOpenAdd(false);
      setForm({ name: '', role: 'TEACHER', subject: 'Maths', phone: '', email: '' });
      setSecretBanner({
        title: `Staff Account Created: ${res.staff.name}`,
        items: [
          { label: 'School Code', value: school?.code || '—' },
          { label: 'Username', value: res.staff.username },
          { label: 'Role', value: res.staff.role },
          { label: 'One-Time Temp Password', value: res.tempPassword },
        ],
      });
      show(`Created ${res.staff.username}`);
    } catch (err) {
      show(err?.message || 'Could not create staff member');
    }
  };

  const handleReset = async (member) => {
    try {
      const res = await resetStaffPassword.mutateAsync(member.id);
      setSecretBanner({
        title: `Password Reset for ${member.name}`,
        items: [
          { label: 'Username', value: member.username },
          { label: 'New One-Time Temp Password', value: res.tempPassword },
        ],
      });
      show('Temporary password issued');
    } catch (err) {
      show(err?.message || 'Reset failed');
    }
  };

  const handleStatus = async (member, status) => {
    try {
      await setStaffStatus.mutateAsync({ id: member.id, status });
      show(`${member.name} set to ${status}`);
    } catch (err) {
      show(err?.message || 'Failed to update status');
    }
  };

  return (
    <>
      <PageHead title="Staff & Faculty Accounts" subtitle="Issue credentials, reset passwords, and manage active status">
        <button type="button" className="btn" onClick={() => setOpenAdd(true)}>+ Add Staff</button>
      </PageHead>

      {secretBanner && <OneTimeSecretBanner title={secretBanner.title} items={secretBanner.items} onDismiss={() => setSecretBanner(null)} />}

      {isLoading ? (
        <LoadingState label="Loading staff directory…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <Card>
          <Table
            pageSize={50}
            cols={[
              { key: 'name', label: 'Name' },
              { key: 'username', label: 'Username' },
              { key: 'role', label: 'Role', render: (r) => <Badge>{r.role}</Badge> },
              { key: 'subject', label: 'Subject', render: (r) => r.subject || '—' },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              {
                key: 'act',
                label: 'Actions',
                render: (r) =>
                  r.role === 'PRINCIPAL' ? (
                    <small className="muted">Principal</small>
                  ) : (
                    <div className="row" style={{ gap: 6 }}>
                      <button type="button" className="btn ghost sm" onClick={() => handleReset(r)}>Reset Password</button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => handleStatus(r, r.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED')}
                      >
                        {r.status === 'DISABLED' ? 'Enable' : 'Disable'}
                      </button>
                    </div>
                  ),
              },
            ]}
            rows={staff}
          />
        </Card>
      )}

      {openAdd && (
        <Modal title="Add Staff / Teacher Account" onClose={() => setOpenAdd(false)}>
          <form onSubmit={handleCreate}>
            <Field label="Full Name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Role">
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="TEACHER">TEACHER</option>
                <option value="CLERK">CLERK (Office)</option>
                <option value="ACCOUNTANT">ACCOUNTANT</option>
                <option value="LIBRARIAN">LIBRARIAN</option>
              </select>
            </Field>
            {form.role === 'TEACHER' && (
              <Field label="Primary Subject"><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
            )}
            <Field label="Phone (optional)"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Email (optional, enables Google Sign-In)"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <button type="submit" className="btn" disabled={createStaff.isPending} style={{ width: '100%' }}>
              {createStaff.isPending ? 'Creating…' : 'Create & Generate One-Time Password'}
            </button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Classes() {
  const [toast, show] = useToast();
  const [selectedClassId, setSelectedClassId] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [allocModal, setAllocModal] = useState(null);
  const [slotForm, setSlotForm] = useState({ day: 'Mon', time: '09:00', subject: 'Maths', teacherId: '' });

  const { data: classesData, isLoading, error, refetch } = useSchoolClasses(true);
  const { data: teachersData } = useSchoolTeachers(true);
  const classes = classesData?.classes || [];
  const teachers = teachersData?.teachers || [];
  const activeClassId = selectedClassId || classes[0]?.id || '';
  const { data: ttData } = useSchoolTimetable(activeClassId);
  const { createClass, updateAllocation, saveTimetableSlot } = useSchoolMutations();

  if (isLoading) return <LoadingState label="Loading classes & timetable…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const addClass = async (e) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    try {
      await createClass.mutateAsync({ name: newClassName.trim() });
      setNewClassName('');
      show('Class section created');
    } catch (err) {
      show(err?.message || 'Failed to add class');
    }
  };

  const saveAlloc = async (e) => {
    e.preventDefault();
    if (!allocModal) return;
    try {
      await updateAllocation.mutateAsync({
        classId: allocModal.id,
        classTeacherId: allocModal.classTeacherId || null,
        subjects: allocModal.subject && allocModal.subjectTeacherId ? [{ subject: allocModal.subject.trim(), teacherId: allocModal.subjectTeacherId }] : undefined,
      });
      setAllocModal(null);
      show('Allocation saved');
    } catch (err) {
      show(err?.message || 'Failed to update allocation');
    }
  };

  const addTimetableSlot = async (e) => {
    e.preventDefault();
    if (!activeClassId) return;
    try {
      await saveTimetableSlot.mutateAsync({
        classId: activeClassId,
        day: slotForm.day,
        time: slotForm.time.trim(),
        subject: slotForm.subject.trim(),
        teacherId: slotForm.teacherId || null,
      });
      show('Timetable slot saved');
    } catch (err) {
      show(err?.message || 'Clash or error saving slot');
    }
  };

  const slots = ttData?.slots || [];

  return (
    <>
      <PageHead title="Classes, Teachers & Timetable" subtitle="Class sections, subject allocations, and weekly slots">
        <form className="row" onSubmit={addClass} style={{ gap: 8 }}>
          <input placeholder="e.g. 6-A" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} style={{ width: 120 }} />
          <button type="submit" className="btn sm" disabled={createClass.isPending}>+ Add Class</button>
        </form>
      </PageHead>

      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Sections ({classes.length})</h3>
          {classes.map((c) => (
            <div className="list-item" key={c.id}>
              <div className="grow">
                <b>{c.name}</b>
                <small className="muted">
                  Teacher: {c.classTeacher?.name || 'Unassigned'} · {c._count?.students ?? 0} students
                </small>
              </div>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setAllocModal({ id: c.id, name: c.name, classTeacherId: c.classTeacher?.id || '', subject: '', subjectTeacherId: teachers[0]?.id || '' })}
              >
                Allocate
              </button>
            </div>
          ))}
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Timetable Slots</h3>
            <select value={activeClassId} onChange={(e) => setSelectedClassId(e.target.value)} style={{ width: 'auto' }}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <form className="row" onSubmit={addTimetableSlot} style={{ gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <select value={slotForm.day} onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })} style={{ width: 'auto' }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input value={slotForm.time} onChange={(e) => setSlotForm({ ...slotForm, time: e.target.value })} placeholder="09:00" style={{ width: 85 }} required />
            <input value={slotForm.subject} onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })} placeholder="Subject" style={{ width: 110 }} required />
            <select value={slotForm.teacherId} onChange={(e) => setSlotForm({ ...slotForm, teacherId: e.target.value })} style={{ flex: 1 }}>
              <option value="">Any teacher</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button type="submit" className="btn sm" disabled={saveTimetableSlot.isPending}>Save Slot</button>
          </form>
          {!slots.length ? (
            <p className="muted">No slots added for this class yet.</p>
          ) : (
            slots.map((sl) => (
              <div className="list-item" key={sl.id}>
                <div className="grow">
                  <b>{sl.day} · {sl.time} — {sl.subject}</b>
                  <small className="muted">{sl.teacher?.name || 'Unassigned'}</small>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>

      {allocModal && (
        <Modal title={`Allocate Teachers — ${allocModal.name}`} onClose={() => setAllocModal(null)}>
          <form onSubmit={saveAlloc}>
            <Field label="Class Teacher">
              <select value={allocModal.classTeacherId} onChange={(e) => setAllocModal({ ...allocModal, classTeacherId: e.target.value })}>
                <option value="">None</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.subject || 'General'})</option>)}
              </select>
            </Field>
            <Field label="Assign Subject (optional)"><input value={allocModal.subject} onChange={(e) => setAllocModal({ ...allocModal, subject: e.target.value })} placeholder="e.g. Science" /></Field>
            <Field label="Subject Teacher">
              <select value={allocModal.subjectTeacherId} onChange={(e) => setAllocModal({ ...allocModal, subjectTeacherId: e.target.value })}>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn" style={{ width: '100%' }}>Save Allocation</button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Attendance() {
  const [toast, show] = useToast();
  const [date, setDate] = useState(TODAY);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [draftMarks, setDraftMarks] = useState(null);

  const { data: sumData, isLoading: sumLoading, error: sumError, refetch } = useSchoolAttendanceSummary(date);
  const { data: classesData } = useSchoolClasses(true);
  const classes = classesData?.classes || [];
  const activeClassId = selectedClassId || classes[0]?.id || '';

  const { data: rosterData } = useSchoolStudents({ page: 1, classId: activeClassId });
  const { data: markedData } = useSchoolAttendanceRecords(activeClassId, date);
  const { saveAttendance } = useSchoolMutations();

  const summary = sumData?.summary || [];
  const students = rosterData?.students || [];
  const existingMap = Object.fromEntries((markedData?.records || []).map((r) => [r.studentId, r.status === 'PRESENT' ? 'P' : 'A']));
  const currentMap = draftMarks || Object.fromEntries(students.map((s) => [s.id, existingMap[s.id] || 'P']));

  const handleSave = async () => {
    if (!activeClassId || !students.length) return;
    try {
      const marks = Object.fromEntries(students.map((s) => [s.id, (currentMap[s.id] || 'P') === 'P' ? 'PRESENT' : 'ABSENT']));
      const res = await saveAttendance.mutateAsync({ classId: activeClassId, date, marks });
      setDraftMarks(null);
      show(`Saved attendance for ${res.count} students`);
    } catch (err) {
      show(err?.message || 'Could not save attendance');
    }
  };

  if (sumLoading) return <LoadingState label="Loading attendance summary…" />;
  if (sumError) return <ErrorState error={sumError} onRetry={refetch} />;

  return (
    <>
      <PageHead title="Attendance Register" subtitle="Daily school summary and office override register">
        <input type="date" max={TODAY} value={date} onChange={(e) => { setDate(e.target.value); setDraftMarks(null); }} style={{ width: 'auto' }} />
      </PageHead>

      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Class Summary ({date})</h3>
          {summary.map((row) => (
            <div className="list-item" key={row.classId} style={{ cursor: 'pointer' }} onClick={() => { setSelectedClassId(row.classId); setDraftMarks(null); }}>
              <div className="grow">
                <b>{row.cls}</b>
                <small className="muted">Teacher: {row.classTeacher} · {row.total} students</small>
              </div>
              {row.marked ? (
                <span><b>{row.present}P</b> / <span className="muted">{row.absent}A</span></span>
              ) : (
                <Badge>PENDING</Badge>
              )}
            </div>
          ))}
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Mark / Edit Class</h3>
            <select value={activeClassId} onChange={(e) => { setSelectedClassId(e.target.value); setDraftMarks(null); }} style={{ width: 'auto' }}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {!students.length ? (
            <p className="muted">No active students in this class.</p>
          ) : (
            <AttendanceMarker
              students={students}
              attendance={currentMap}
              onToggle={(sid) => setDraftMarks({ ...currentMap, [sid]: currentMap[sid] === 'P' ? 'A' : 'P' })}
              onMarkAll={(val) => setDraftMarks(Object.fromEntries(students.map((s) => [s.id, val])))}
              onSave={handleSave}
              saveLabel={saveAttendance.isPending ? 'Saving…' : 'Save Attendance'}
            />
          )}
        </Card>
      </div>
      {toast}
    </>
  );
}

export function Fees() {
  const { school } = usePortalAuth();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [genOpen, setGenOpen] = useState(false);
  const [genForm, setGenForm] = useState({ month: 'November 2026', amount: 3500, dueDate: TODAY, classId: '' });
  const [collecting, setCollecting] = useState(null);
  const [receiptFee, setReceiptFee] = useState(null);

  const { data: classesData } = useSchoolClasses(true);
  const { data, isLoading, error, refetch } = useSchoolFees({ page, status, q });
  const { data: ledgerData } = useSchoolFeePayments(receiptFee?.id);
  const { generateFees, collectFee } = useSchoolMutations();

  const classes = classesData?.classes || [];
  const fees = data?.fees || [];
  const totals = data?.totals || {};

  const handleGenerate = async (e) => {
    e.preventDefault();
    try {
      const res = await generateFees.mutateAsync({
        month: genForm.month.trim(),
        amount: Number(genForm.amount),
        dueDate: genForm.dueDate,
        ...(genForm.classId ? { classId: genForm.classId } : {}),
      });
      setGenOpen(false);
      show(`Generated ${res.created} invoices (${res.skipped} skipped)`);
    } catch (err) {
      show(err?.message || 'Generation failed');
    }
  };

  const handleCollect = async (e) => {
    e.preventDefault();
    if (!collecting) return;
    try {
      const res = await collectFee.mutateAsync({
        feeId: collecting.id,
        amount: Number(collecting.amount),
        mode: collecting.mode,
      });
      setCollecting(null);
      show(`Receipt ${res.payment.receiptNo} recorded (${formatCurrency(res.payment.amount)})`);
    } catch (err) {
      show(err?.message || 'Collection failed');
    }
  };

  return (
    <>
      <PageHead title="Fees & Receipt Ledger" subtitle="Server-side atomic receipts and monthly billing">
        <button type="button" className="btn" onClick={() => setGenOpen(true)}>+ Generate Monthly Fees</button>
      </PageHead>

      <div className="kpis">
        <Stat label="Total Collected" value={formatCurrency(totals.collected ?? 0)} />
        <Stat label="Pending Dues" value={formatCurrency(totals.pending ?? 0)} red />
        <Stat label="Overdue Invoices" value={totals.overdueCount ?? 0} />
      </div>

      <Card style={{ marginBottom: 14 }}>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(qInput.trim());
          }}
          style={{ gap: 10, flexWrap: 'wrap' }}
        >
          <input className="search" placeholder="Student name or Adm No…" value={qInput} onChange={(e) => setQInput(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All Statuses</option>
            <option value="DUE">DUE</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="OVERDUE">OVERDUE</option>
            <option value="PAID">PAID</option>
          </select>
          <button type="submit" className="btn ghost">Filter</button>
        </form>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading fee invoices…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !fees.length ? (
        <EmptyState title="No fee invoices match filters" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'student', label: 'Student', render: (r) => `${r.student?.name} (${r.student?.admNo})` },
              { key: 'cls', label: 'Class', render: (r) => r.student?.cls?.name || '—' },
              { key: 'month', label: 'Month' },
              { key: 'total', label: 'Total', render: (r) => formatCurrency(r.total) },
              { key: 'paid', label: 'Paid', render: (r) => formatCurrency(r.paid) },
              { key: 'bal', label: 'Balance', render: (r) => formatCurrency(Math.max(0, r.total - r.paid)) },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              {
                key: 'act',
                label: 'Actions',
                render: (r) => (
                  <div className="row" style={{ gap: 6 }}>
                    {r.status !== 'PAID' && (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => setCollecting({ id: r.id, studentName: r.student?.name, maxAmount: Math.max(0, r.total - r.paid), amount: Math.max(0, r.total - r.paid), mode: 'Cash' })}
                      >
                        Collect
                      </button>
                    )}
                    <button type="button" className="btn ghost sm" onClick={() => setReceiptFee(r)}>Receipts</button>
                  </div>
                ),
              },
            ]}
            rows={fees}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}

      {genOpen && (
        <Modal title="Generate Monthly Fee Invoices" onClose={() => setGenOpen(false)}>
          <form onSubmit={handleGenerate}>
            <Field label="Month Label"><input value={genForm.month} onChange={(e) => setGenForm({ ...genForm, month: e.target.value })} required /></Field>
            <Field label="Fee Amount (₹)"><input type="number" min={100} value={genForm.amount} onChange={(e) => setGenForm({ ...genForm, amount: e.target.value })} required /></Field>
            <Field label="Due Date"><input type="date" value={genForm.dueDate} onChange={(e) => setGenForm({ ...genForm, dueDate: e.target.value })} required /></Field>
            <Field label="Scope (Class optional)">
              <select value={genForm.classId} onChange={(e) => setGenForm({ ...genForm, classId: e.target.value })}>
                <option value="">All Classes in School</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn" disabled={generateFees.isPending} style={{ width: '100%' }}>
              Generate Invoices (Idempotent)
            </button>
          </form>
        </Modal>
      )}

      {collecting && (
        <Modal title={`Collect Fee — ${collecting.studentName}`} onClose={() => setCollecting(null)}>
          <form onSubmit={handleCollect}>
            <Field label={`Amount (Max ${formatCurrency(collecting.maxAmount)})`}>
              <input type="number" min={1} max={collecting.maxAmount} value={collecting.amount} onChange={(e) => setCollecting({ ...collecting, amount: e.target.value })} required />
            </Field>
            <Field label="Payment Mode">
              <select value={collecting.mode} onChange={(e) => setCollecting({ ...collecting, mode: e.target.value })}>
                {['Cash', 'UPI', 'Card', 'Bank Transfer', 'Cheque'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn" disabled={collectFee.isPending} style={{ width: '100%' }}>
              Confirm Payment & Issue Receipt
            </button>
          </form>
        </Modal>
      )}

      {receiptFee && (
        <Modal title={`Fee Ledger — ${receiptFee.student?.name} (${receiptFee.month})`} onClose={() => setReceiptFee(null)}>
          <div style={{ marginBottom: 12 }}>
            <small className="muted">{school?.name} · {receiptFee.student?.admNo}</small>
          </div>
          {(ledgerData?.payments || []).length === 0 ? (
            <p className="muted">No payment transactions recorded on this invoice yet.</p>
          ) : (
            (ledgerData?.payments || []).map((pm) => (
              <div className="list-item" key={pm.id}>
                <div className="grow">
                  <b>{pm.receiptNo}</b>
                  <small className="muted">{pm.mode} · {new Date(pm.createdAt).toLocaleString('en-IN')}</small>
                </div>
                <strong>{formatCurrency(pm.amount)}</strong>
              </div>
            ))
          )}
          <div className="row no-print" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
            <button type="button" className="btn ghost sm" onClick={() => window.print()}>Print Receipt</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}
