import { useState } from 'react';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Modal,
  PageHead,
  PaginationBar,
  SchoolLogoAvatar,
  Table,
  contrastWithWhite,
  formatCurrency,
  safeBrandColor,
  uploadFileWithPresign,
  useToast,
} from '@school/ui';
import { TODAY, usePortalAuth } from '@school/store';
import {
  useSchoolAssignmentSubmissions,
  useSchoolAssignments,
  useSchoolClasses,
  useSchoolEvents,
  useSchoolHelpdesk,
  useSchoolLeaves,
  useSchoolLibraryCatalog,
  useSchoolLibraryIssues,
  useSchoolMutations,
  useSchoolNotices,
  useSchoolReport,
  useSchoolResults,
  useSchoolRoutes,
  useSchoolSettings,
  useSchoolStudents,
} from './SchoolStore.jsx';

export function Results() {
  const [exam, setExam] = useState('Half Yearly');
  const [classId, setClassId] = useState('');
  const { data: classesData } = useSchoolClasses(true);
  const { data, isLoading, error, refetch } = useSchoolResults({ exam, classId });

  const classes = classesData?.classes || [];
  const results = data?.results || [];
  const subjects = [...new Set(results.flatMap((r) => Object.keys(r.marks || {})))];

  return (
    <>
      <PageHead title="Exam Results" subtitle={`Consolidated subject marks (${data?.academicYear || ''})`}>
        <select value={exam} onChange={(e) => setExam(e.target.value)} style={{ width: 'auto' }}>
          {['Half Yearly', 'Unit Test 1', 'Annual Exam'].map((ex) => <option key={ex} value={ex}>{ex}</option>)}
        </select>
        <select value={classId} onChange={(e) => setClassId(e.target.value)} style={{ width: 'auto' }}>
          <option value="">All Classes</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </PageHead>

      {isLoading ? (
        <LoadingState label="Loading results…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !results.length ? (
        <EmptyState title="No exam marks entered yet" subtitle="Teachers enter marks from the Teacher Portal." />
      ) : (
        <Card>
          <Table
            pageSize={50}
            cols={[
              { key: 'roll', label: 'Roll', render: (r) => r.student?.roll ?? '—' },
              { key: 'name', label: 'Student', render: (r) => r.student?.name || '—' },
              { key: 'cls', label: 'Class', render: (r) => r.student?.cls?.name || '—' },
              ...subjects.map((sub) => ({ key: sub, label: sub, render: (r) => r.marks?.[sub] ?? '—' })),
              { key: 'total', label: 'Total', render: (r) => `${r.total}/${r.max}` },
              { key: 'pct', label: '%', render: (r) => <b>{r.pct}%</b> },
            ]}
            rows={results}
          />
        </Card>
      )}
    </>
  );
}

export function Homework() {
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [classId, setClassId] = useState('');
  const [openAdd, setOpenAdd] = useState(false);
  const [viewSubsId, setViewSubsId] = useState(null);
  const [form, setForm] = useState({ classId: '', title: '', subject: 'Maths', dueDate: TODAY });

  const { data: classesData } = useSchoolClasses(true);
  const { data, isLoading, error, refetch } = useSchoolAssignments({ page, classId });
  const { data: subsData } = useSchoolAssignmentSubmissions(viewSubsId);
  const { createAssignment } = useSchoolMutations();

  const classes = classesData?.classes || [];
  const assignments = data?.assignments || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await createAssignment.mutateAsync({
        classId: form.classId || classes[0]?.id,
        title: form.title.trim(),
        subject: form.subject.trim(),
        dueDate: form.dueDate,
      });
      setOpenAdd(false);
      setForm({ classId: classes[0]?.id || '', title: '', subject: 'Maths', dueDate: TODAY });
      show('Assignment published');
    } catch (err) {
      show(err?.message || 'Failed to publish assignment');
    }
  };

  return (
    <>
      <PageHead title="Assignments & Homework" subtitle="Track class homework and student submissions">
        <select value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }} style={{ width: 'auto' }}>
          <option value="">All Classes</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => { setForm({ classId: classes[0]?.id || '', title: '', subject: 'Maths', dueDate: TODAY }); setOpenAdd(true); }}>
          + Assign Homework
        </button>
      </PageHead>

      {isLoading ? (
        <LoadingState label="Loading assignments…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !assignments.length ? (
        <EmptyState title="No assignments published yet" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'title', label: 'Title' },
              { key: 'subject', label: 'Subject' },
              { key: 'cls', label: 'Class', render: (r) => r.cls?.name || '—' },
              { key: 'teacher', label: 'Assigned By', render: (r) => r.teacher?.name || '—' },
              { key: 'dueDate', label: 'Due Date' },
              { key: 'subs', label: 'Submissions', render: (r) => `${r._count?.submissions ?? 0} / ${r.cls?._count?.students ?? '-'}` },
              { key: 'act', label: 'Details', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setViewSubsId(r.id)}>View Roster</button> },
            ]}
            rows={assignments}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}

      {openAdd && (
        <Modal title="Publish Assignment" onClose={() => setOpenAdd(false)}>
          <form onSubmit={handleCreate}>
            <Field label="Class">
              <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Subject"><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required /></Field>
            <Field label="Title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
            <Field label="Due Date"><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required /></Field>
            <button type="submit" className="btn" disabled={createAssignment.isPending} style={{ width: '100%' }}>Publish</button>
          </form>
        </Modal>
      )}

      {viewSubsId && (
        <Modal title={`Submissions — ${subsData?.assignment?.title || ''}`} onClose={() => setViewSubsId(null)}>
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

export function Notices() {
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [nForm, setNForm] = useState({ title: '', body: '', audience: 'ALL' });
  const [eForm, setEForm] = useState({ title: '', date: TODAY, type: 'EVENT' });

  const { data: nData, isLoading: nLoad, error: nErr, refetch: nRefetch } = useSchoolNotices(page);
  const { data: eData } = useSchoolEvents();
  const { createNotice, deleteNotice, createEvent, deleteEvent } = useSchoolMutations();

  const notices = nData?.notices || [];
  const events = eData?.events || [];

  const publishNotice = async (e) => {
    e.preventDefault();
    try {
      await createNotice.mutateAsync(nForm);
      setNForm({ title: '', body: '', audience: 'ALL' });
      show('Notice published');
    } catch (err) {
      show(err?.message || 'Failed to publish notice');
    }
  };

  const addEvent = async (e) => {
    e.preventDefault();
    try {
      await createEvent.mutateAsync(eForm);
      setEForm({ title: '', date: TODAY, type: 'EVENT' });
      show('Event scheduled');
    } catch (err) {
      show(err?.message || 'Failed to add event');
    }
  };

  return (
    <>
      <PageHead title="Notices & Academic Calendar" subtitle="Campus circulars, holidays, exams, and PTMs" />
      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Publish Circular</h3>
          <form onSubmit={publishNotice}>
            <Field label="Title"><input value={nForm.title} onChange={(e) => setNForm({ ...nForm, title: e.target.value })} required /></Field>
            <Field label="Audience">
              <select value={nForm.audience} onChange={(e) => setNForm({ ...nForm, audience: e.target.value })}>
                <option value="ALL">Everyone (All)</option>
                <option value="PARENTS">Parents & Students</option>
                <option value="STAFF">Staff & Teachers</option>
              </select>
            </Field>
            <Field label="Message"><textarea rows={3} value={nForm.body} onChange={(e) => setNForm({ ...nForm, body: e.target.value })} required /></Field>
            <button type="submit" className="btn" disabled={createNotice.isPending}>Publish Notice</button>
          </form>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '18px 0' }} />
          {nLoad ? <LoadingState rows={3} /> : nErr ? <ErrorState error={nErr} onRetry={nRefetch} /> : notices.map((n) => (
            <div className="list-item" key={n.id}>
              <div className="grow">
                <b>{n.title}</b>
                <small className="muted">{n.body}</small>
              </div>
              <Badge>{n.audience}</Badge>
              <button type="button" className="btn ghost sm" onClick={() => deleteNotice.mutateAsync(n.id).then(() => show('Deleted')).catch((err) => show(err.message))}>Delete</button>
            </div>
          ))}
          <PaginationBar pagination={nData?.pagination} onPageChange={setPage} />
        </Card>

        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Events & Holidays</h3>
          <form onSubmit={addEvent} style={{ marginBottom: 14 }}>
            <Field label="Event Title"><input value={eForm.title} onChange={(e) => setEForm({ ...eForm, title: e.target.value })} required /></Field>
            <div className="row" style={{ gap: 10 }}>
              <Field label="Date"><input type="date" value={eForm.date} onChange={(e) => setEForm({ ...eForm, date: e.target.value })} required /></Field>
              <Field label="Type">
                <select value={eForm.type} onChange={(e) => setEForm({ ...eForm, type: e.target.value })}>
                  {['EVENT', 'HOLIDAY', 'EXAM', 'PTM'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
            </div>
            <button type="submit" className="btn ghost" disabled={createEvent.isPending}>+ Add Event</button>
          </form>
          {events.map((ev) => (
            <div className="list-item" key={ev.id}>
              <div className="grow">
                <b>{ev.title}</b>
                <small className="muted">{ev.date}</small>
              </div>
              <Badge>{ev.type}</Badge>
              <button type="button" className="btn ghost sm" onClick={() => deleteEvent.mutateAsync(ev.id).then(() => show('Removed')).catch((err) => show(err.message))}>Delete</button>
            </div>
          ))}
        </Card>
      </div>
      {toast}
    </>
  );
}

export function Leaves() {
  const { user } = usePortalAuth();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, isLoading, error, refetch } = useSchoolLeaves(page, status);
  const { decideLeave } = useSchoolMutations();
  const isPrincipal = user?.role === 'PRINCIPAL';

  if (isLoading) return <LoadingState label="Loading leave requests…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const leaves = data?.leaves || [];

  const act = async (id, nextStatus) => {
    try {
      await decideLeave.mutateAsync({ id, status: nextStatus });
      show(`Leave ${nextStatus.toLowerCase()}`);
    } catch (err) {
      show(err?.message || 'Could not update leave');
    }
  };

  return (
    <>
      <PageHead title="Leave Approvals" subtitle="Staff and student leave requests">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={{ width: 'auto' }}>
          <option value="">All Requests</option>
          <option value="PENDING">Pending Only</option>
        </select>
      </PageHead>
      {!leaves.length ? (
        <EmptyState title="No leave requests found" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'who', label: 'Applicant', render: (r) => r.kind === 'STAFF' ? `${r.user?.name || 'Staff'} (${r.user?.role})` : `${r.student?.name || 'Student'} (${r.student?.cls?.name || ''})` },
              { key: 'kind', label: 'Type' },
              { key: 'dates', label: 'Dates', render: (r) => `${r.fromDate} → ${r.toDate}` },
              { key: 'reason', label: 'Reason' },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              ...(isPrincipal
                ? [{
                    key: 'act',
                    label: 'Decision',
                    render: (r) => r.status === 'PENDING' ? (
                      <div className="row" style={{ gap: 6 }}>
                        <button type="button" className="btn sm" onClick={() => act(r.id, 'APPROVED')}>Approve</button>
                        <button type="button" className="btn ghost sm" onClick={() => act(r.id, 'REJECTED')}>Reject</button>
                      </div>
                    ) : '—',
                  }]
                : []),
            ]}
            rows={leaves}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
      {toast}
    </>
  );
}

export function Transport() {
  const [toast, show] = useToast();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({ name: '', busNumber: '', driverName: '', driverPhone: '', stopsText: '' });
  const { data, isLoading, error, refetch } = useSchoolRoutes(true);
  const { createRoute, deleteRoute } = useSchoolMutations();

  if (isLoading) return <LoadingState label="Loading transport routes…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const routes = data?.routes || [];

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await createRoute.mutateAsync({
        name: form.name.trim(),
        busNumber: form.busNumber.trim(),
        driverName: form.driverName.trim() || '-',
        driverPhone: form.driverPhone.trim() || '-',
        stops: form.stopsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setOpenAdd(false);
      setForm({ name: '', busNumber: '', driverName: '', driverPhone: '', stopsText: '' });
      show('Route created');
    } catch (err) {
      show(err?.message || 'Failed to add route');
    }
  };

  return (
    <>
      <PageHead title="School Transport" subtitle="Bus routes, drivers, and assigned students">
        <button type="button" className="btn" onClick={() => setOpenAdd(true)}>+ Add Route</button>
      </PageHead>
      <Card>
        {!routes.length ? (
          <EmptyState title="No bus routes configured" />
        ) : (
          <Table
            pageSize={50}
            cols={[
              { key: 'name', label: 'Route Name' },
              { key: 'busNumber', label: 'Bus No' },
              { key: 'driverName', label: 'Driver', render: (r) => `${r.driverName} (${r.driverPhone})` },
              { key: 'stops', label: 'Stops', render: (r) => (r.stops || []).join(' → ') || '—' },
              { key: 'students', label: 'Students', render: (r) => r._count?.students ?? 0 },
              { key: 'act', label: 'Action', render: (r) => <button type="button" className="btn ghost sm" onClick={() => deleteRoute.mutateAsync(r.id).then(() => show('Deleted')).catch((err) => show(err.message))}>Delete</button> },
            ]}
            rows={routes}
          />
        )}
      </Card>
      {openAdd && (
        <Modal title="Add Bus Route" onClose={() => setOpenAdd(false)}>
          <form onSubmit={handleAdd}>
            <Field label="Route Name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Bus Number"><input value={form.busNumber} onChange={(e) => setForm({ ...form, busNumber: e.target.value })} required /></Field>
            <Field label="Driver Name"><input value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} /></Field>
            <Field label="Driver Phone"><input value={form.driverPhone} onChange={(e) => setForm({ ...form, driverPhone: e.target.value })} /></Field>
            <Field label="Stops (comma-separated)"><input value={form.stopsText} onChange={(e) => setForm({ ...form, stopsText: e.target.value })} placeholder="Gate 1, Square, Colony" /></Field>
            <button type="submit" className="btn" style={{ width: '100%' }}>Create Route</button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Library() {
  const [toast, show] = useToast();
  const [tab, setTab] = useState('catalog');
  const [catPage, setCatPage] = useState(1);
  const [issPage, setIssPage] = useState(1);
  const [bookModal, setBookModal] = useState(false);
  const [issueModal, setIssueModal] = useState(false);
  const [bForm, setBForm] = useState({ title: '', author: '', category: 'Science', copies: 3 });
  const [iForm, setIForm] = useState({ bookId: '', studentId: '', dueDate: TODAY });

  const { data: catData, isLoading: catLoad, error: catErr } = useSchoolLibraryCatalog(catPage);
  const { data: issData, isLoading: issLoad } = useSchoolLibraryIssues(issPage);
  const { data: stuData } = useSchoolStudents({ page: 1 });
  const { addBook, issueBook, returnBook } = useSchoolMutations();

  const books = catData?.books || [];
  const issues = issData?.issues || [];
  const students = stuData?.students || [];

  return (
    <>
      <PageHead title="Library Desk" subtitle="Catalog stock and concurrent-safe book issues">
        <button type="button" className="btn ghost" onClick={() => { setIForm({ bookId: books.find((b) => b.available > 0)?.id || '', studentId: students[0]?.id || '', dueDate: TODAY }); setIssueModal(true); }}>
          Issue Book
        </button>
        <button type="button" className="btn" onClick={() => setBookModal(true)}>+ Add Book</button>
      </PageHead>
      <div className="pills">
        <button type="button" className={tab === 'catalog' ? 'on' : ''} onClick={() => setTab('catalog')}>Book Catalog</button>
        <button type="button" className={tab === 'issues' ? 'on' : ''} onClick={() => setTab('issues')}>Issued & Returns</button>
      </div>
      {tab === 'catalog' ? (
        catLoad ? <LoadingState /> : catErr ? <ErrorState error={catErr} /> : (
          <Card>
            <Table
              pageSize={25}
              cols={[
                { key: 'title', label: 'Title' },
                { key: 'author', label: 'Author' },
                { key: 'category', label: 'Category' },
                { key: 'copies', label: 'Total Copies' },
                { key: 'available', label: 'Available', render: (r) => <Badge>{r.available}</Badge> },
              ]}
              rows={books}
            />
            <PaginationBar pagination={catData?.pagination} onPageChange={setCatPage} />
          </Card>
        )
      ) : (
        issLoad ? <LoadingState /> : (
          <Card>
            <Table
              pageSize={25}
              cols={[
                { key: 'book', label: 'Book', render: (r) => r.book?.title || '—' },
                { key: 'student', label: 'Student', render: (r) => `${r.student?.name || ''} (${r.student?.cls?.name || ''})` },
                { key: 'issuedDate', label: 'Issued' },
                { key: 'dueDate', label: 'Due' },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                {
                  key: 'act',
                  label: 'Action',
                  render: (r) => r.status !== 'RETURNED' ? <button type="button" className="btn sm" onClick={() => returnBook.mutateAsync(r.id).then(() => show('Returned')).catch((e) => show(e.message))}>Return</button> : '—',
                },
              ]}
              rows={issues}
            />
            <PaginationBar pagination={issData?.pagination} onPageChange={setIssPage} />
          </Card>
        )
      )}

      {bookModal && (
        <Modal title="Add Library Book" onClose={() => setBookModal(false)}>
          <form onSubmit={(e) => { e.preventDefault(); addBook.mutateAsync({ ...bForm, copies: Number(bForm.copies) }).then(() => { setBookModal(false); show('Book added'); }).catch((err) => show(err.message)); }}>
            <Field label="Title"><input value={bForm.title} onChange={(e) => setBForm({ ...bForm, title: e.target.value })} required /></Field>
            <Field label="Author"><input value={bForm.author} onChange={(e) => setBForm({ ...bForm, author: e.target.value })} required /></Field>
            <Field label="Category"><input value={bForm.category} onChange={(e) => setBForm({ ...bForm, category: e.target.value })} required /></Field>
            <Field label="Copies"><input type="number" min={1} value={bForm.copies} onChange={(e) => setBForm({ ...bForm, copies: e.target.value })} required /></Field>
            <button type="submit" className="btn" style={{ width: '100%' }}>Save Book</button>
          </form>
        </Modal>
      )}

      {issueModal && (
        <Modal title="Issue Book to Student" onClose={() => setIssueModal(false)}>
          <form onSubmit={(e) => { e.preventDefault(); issueBook.mutateAsync(iForm).then(() => { setIssueModal(false); show('Book issued'); }).catch((err) => show(err.message)); }}>
            <Field label="Book">
              <select value={iForm.bookId} onChange={(e) => setIForm({ ...iForm, bookId: e.target.value })} required>
                <option value="">Choose available book</option>
                {books.filter((b) => b.available > 0).map((b) => <option key={b.id} value={b.id}>{b.title} ({b.available} left)</option>)}
              </select>
            </Field>
            <Field label="Student">
              <select value={iForm.studentId} onChange={(e) => setIForm({ ...iForm, studentId: e.target.value })} required>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.admNo})</option>)}
              </select>
            </Field>
            <Field label="Due Date"><input type="date" value={iForm.dueDate} onChange={(e) => setIForm({ ...iForm, dueDate: e.target.value })} required /></Field>
            <button type="submit" className="btn" style={{ width: '100%' }}>Confirm Issue</button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function HelpDesk() {
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [replying, setReplying] = useState(null);
  const { data, isLoading, error, refetch } = useSchoolHelpdesk(page);
  const { replyTicket } = useSchoolMutations();

  if (isLoading) return <LoadingState label="Loading helpdesk tickets…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const tickets = data?.tickets || [];

  return (
    <>
      <PageHead title="Parent Help Desk" subtitle="Support inquiries raised by parents and guardians" />
      <Card>
        {!tickets.length ? (
          <EmptyState title="No support tickets" />
        ) : (
          <Table
            pageSize={25}
            cols={[
              { key: 'studentName', label: 'Student' },
              { key: 'cls', label: 'Class' },
              { key: 'subject', label: 'Subject' },
              { key: 'message', label: 'Message' },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              { key: 'act', label: 'Reply', render: (r) => <button type="button" className="btn ghost sm" onClick={() => setReplying({ id: r.id, subject: r.subject, reply: r.reply || '' })}>{r.reply ? 'Update' : 'Resolve'}</button> },
            ]}
            rows={tickets}
          />
        )}
        <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
      </Card>

      {replying && (
        <Modal title={`Resolve — ${replying.subject}`} onClose={() => setReplying(null)}>
          <form onSubmit={(e) => { e.preventDefault(); replyTicket.mutateAsync({ id: replying.id, reply: replying.reply.trim() }).then(() => { setReplying(null); show('Ticket resolved'); }).catch((err) => show(err.message)); }}>
            <Field label="Official Response"><textarea rows={4} value={replying.reply} onChange={(e) => setReplying({ ...replying, reply: e.target.value })} required /></Field>
            <button type="submit" className="btn" style={{ width: '100%' }}>Send Reply & Resolve</button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Reports() {
  const { user, client } = usePortalAuth();
  const [toast, show] = useToast();
  const canFees = user?.role === 'PRINCIPAL' || user?.role === 'ACCOUNTANT';
  const canAtt = user?.role === 'PRINCIPAL' || user?.role === 'CLERK';
  const [tab, setTab] = useState(canFees ? 'fees' : 'attendance');
  const [page, setPage] = useState(1);
  const [date, setDate] = useState(TODAY);

  const { data, isLoading, error, refetch } = useSchoolReport(tab, { page, date: tab === 'attendance' ? date : '' }, true);
  const rows = data?.rows || [];

  const exportCsv = async () => {
    try {
      const blob = await client.downloadBlob(`/api/v1/school/reports/${tab}`, {
        query: { format: 'csv', ...(tab === 'attendance' ? { date } : {}) },
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${tab}-report.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      show(err?.message || 'Export failed');
    }
  };

  return (
    <>
      <PageHead title="School Reports & Exports" subtitle="Replica-backed paginated reports and streamed CSV downloads">
        {tab === 'attendance' && <input type="date" max={TODAY} value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} style={{ width: 'auto' }} />}
        <button type="button" className="btn" onClick={exportCsv}>Export CSV</button>
      </PageHead>

      <div className="pills">
        {canFees && <button type="button" className={tab === 'fees' ? 'on' : ''} onClick={() => { setTab('fees'); setPage(1); }}>Fee Register</button>}
        {canFees && <button type="button" className={tab === 'defaulters' ? 'on' : ''} onClick={() => { setTab('defaulters'); setPage(1); }}>Fee Defaulters</button>}
        {canAtt && <button type="button" className={tab === 'attendance' ? 'on' : ''} onClick={() => { setTab('attendance'); setPage(1); }}>Daily Attendance</button>}
      </div>

      {isLoading ? (
        <LoadingState label="Running report query…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !rows.length ? (
        <EmptyState title="No rows returned for this report" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={
              tab === 'attendance'
                ? [
                    { key: 'adm', label: 'Adm No', render: (r) => r.student?.admNo },
                    { key: 'stu', label: 'Student', render: (r) => r.student?.name },
                    { key: 'cls', label: 'Class', render: (r) => r.cls?.name },
                    { key: 'date', label: 'Date' },
                    { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                  ]
                : [
                    { key: 'adm', label: 'Adm No', render: (r) => r.student?.admNo },
                    { key: 'stu', label: 'Student', render: (r) => r.student?.name },
                    { key: 'cls', label: 'Class', render: (r) => r.student?.cls?.name },
                    { key: 'month', label: 'Month' },
                    { key: 'total', label: 'Total', render: (r) => formatCurrency(r.total) },
                    { key: 'paid', label: 'Paid', render: (r) => formatCurrency(r.paid) },
                    { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                  ]
            }
            rows={rows}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
      {toast}
    </>
  );
}

const BRAND_SWATCHES = [
  { hex: '#e11d2e', name: 'Edunoxis Crimson' },
  { hex: '#b91c1c', name: 'Deep Red' },
  { hex: '#1d4ed8', name: 'Royal Blue' },
  { hex: '#047857', name: 'Emerald' },
  { hex: '#6d28d9', name: 'Indigo Violet' },
  { hex: '#0f766e', name: 'Teal' },
];

export function Settings() {
  const { user, client, refreshMe } = usePortalAuth();
  const [toast, show] = useToast();
  const { data, isLoading, error, refetch } = useSchoolSettings();
  const { updateSettings, updateBranding } = useSchoolMutations();
  const [tab, setTab] = useState('branding');
  const [form, setForm] = useState(null);
  const [brandForm, setBrandForm] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  if (isLoading) return <LoadingState label="Loading campus settings…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const s = data?.school || {};
  const val = form || { name: s.name || '', city: s.city || '', academicYear: s.academicYear || '2026-27' };
  const bVal = brandForm || {
    displayName: s.displayName || s.name || '',
    shortName: s.shortName || '',
    tagline: s.tagline || '',
    brandColor: s.brandColor || '',
    logoUrl: s.logoUrl || '',
    logoFileId: s.logoFileId || '',
  };
  const isPrincipal = user?.role === 'PRINCIPAL';

  const save = async (e) => {
    e.preventDefault();
    try {
      await updateSettings.mutateAsync({ name: val.name.trim(), city: val.city.trim(), academicYear: val.academicYear.trim() });
      await refreshMe();
      setForm(null);
      show('Settings saved');
    } catch (err) {
      show(err?.message || 'Save failed');
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return show('Please choose a PNG, JPEG, or WebP logo image (SVG is not allowed).');
    }
    if (file.size > 1 * 1024 * 1024) {
      return show('Logo image must be 1 MB or smaller.');
    }
    setUploadingLogo(true);
    try {
      const uploaded = await uploadFileWithPresign(client, { file, category: 'BRANDING' });
      const res = await updateBranding.mutateAsync({ logoFileId: uploaded.id });
      await refreshMe();
      setBrandForm((prev) => ({
        ...(prev || bVal),
        logoFileId: uploaded.id,
        logoUrl: res?.school?.logoUrl || '',
      }));
      show('Logo uploaded and applied');
    } catch (err) {
      if (err?.code === 'STORAGE_NOT_CONFIGURED' || err?.status === 501) {
        show('Object storage (S3) is not configured here. Enter an https:// PNG/JPG logo URL below or use initials.');
      } else {
        show(err?.message || 'Logo upload failed');
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  const saveBranding = async (e) => {
    e.preventDefault();
    try {
      const color = bVal.brandColor.trim();
      if (color && !safeBrandColor(color)) {
        return show('Brand color must be a valid hex (#RRGGBB) with strong white-text contrast.');
      }
      await updateBranding.mutateAsync({
        displayName: bVal.displayName.trim(),
        shortName: bVal.shortName.trim().toUpperCase(),
        tagline: bVal.tagline.trim() || null,
        brandColor: color || null,
        ...(bVal.logoFileId && !bVal.logoUrl.trim() ? { logoFileId: bVal.logoFileId } : { logoUrl: bVal.logoUrl.trim() || null }),
      });
      await refreshMe();
      setBrandForm(null);
      show('Institution branding updated');
    } catch (err) {
      show(err?.message || 'Could not update branding');
    }
  };

  const previewSchool = {
    ...s,
    displayName: bVal.displayName || s.name,
    shortName: bVal.shortName || s.shortName,
    tagline: bVal.tagline,
    brandColor: safeBrandColor(bVal.brandColor) || s.brandColor,
    logoUrl: bVal.logoUrl || s.logoUrl,
  };
  const typedColor = bVal.brandColor.trim();
  const colorContrast = /^#[0-9a-fA-F]{6}$/.test(typedColor) ? contrastWithWhite(typedColor) : null;

  return (
    <>
      <PageHead
        title="Institution Settings"
        subtitle={`Code: ${s.code || '—'} · Type: ${s.institutionType || 'SCHOOL'} · Plan: ${s.plan?.name || '—'}`}
      />

      <div className="pills" role="tablist" aria-label="Settings sections" style={{ marginBottom: 16 }}>
        <button type="button" role="tab" aria-selected={tab === 'branding'} className={tab === 'branding' ? 'on' : ''} onClick={() => setTab('branding')}>
          Branding
        </button>
        <button type="button" role="tab" aria-selected={tab === 'general'} className={tab === 'general' ? 'on' : ''} onClick={() => setTab('general')}>
          Campus Settings
        </button>
      </div>

      {tab === 'branding' ? (
        <div className="grid2">
          <Card>
            <h3 style={{ margin: '0 0 6px' }}>Institution Branding</h3>
            <p className="muted" style={{ margin: '0 0 14px', fontSize: 13 }}>
              Customize how your school or college appears across login screens, headers, and mobile apps.
            </p>
            <form onSubmit={saveBranding}>
              <Field label="Display Name">
                <input
                  value={bVal.displayName}
                  onChange={(e) => setBrandForm({ ...bVal, displayName: e.target.value })}
                  disabled={!isPrincipal}
                  maxLength={120}
                  required
                />
              </Field>
              <div className="row" style={{ gap: 10 }}>
                <div className="grow">
                  <Field label="Short Name (Badge / Tab)">
                    <input
                      value={bVal.shortName}
                      onChange={(e) => setBrandForm({ ...bVal, shortName: e.target.value.toUpperCase() })}
                      disabled={!isPrincipal}
                      maxLength={16}
                      placeholder="e.g. SVM"
                      required
                    />
                  </Field>
                </div>
                <div className="grow">
                  <Field label="Institution Type (Read-Only)">
                    <input value={s.institutionType || 'SCHOOL'} disabled />
                  </Field>
                </div>
              </div>
              <Field label="Tagline">
                <input
                  value={bVal.tagline}
                  onChange={(e) => setBrandForm({ ...bVal, tagline: e.target.value })}
                  disabled={!isPrincipal}
                  maxLength={160}
                  placeholder="e.g. Knowledge · Character · Excellence"
                />
              </Field>
              <Field label="Brand Accent Color" hint={colorContrast != null ? `Contrast vs white: ${colorContrast.toFixed(1)}:1 ${colorContrast >= 4.5 ? '(Accessible)' : '(Too light — needs >= 4.5:1)'}` : 'Leave empty to use default Edunoxis Crimson'}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  {BRAND_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      disabled={!isPrincipal}
                      aria-label={sw.name}
                      title={sw.name}
                      onClick={() => setBrandForm({ ...bVal, brandColor: sw.hex })}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 999,
                        background: sw.hex,
                        border: bVal.brandColor.toLowerCase() === sw.hex ? '3px solid var(--text)' : '1px solid var(--border)',
                        cursor: isPrincipal ? 'pointer' : 'default',
                      }}
                    />
                  ))}
                  {bVal.brandColor && isPrincipal && (
                    <button type="button" className="btn ghost sm" onClick={() => setBrandForm({ ...bVal, brandColor: '' })}>
                      Reset Red
                    </button>
                  )}
                </div>
                <input
                  value={bVal.brandColor}
                  onChange={(e) => setBrandForm({ ...bVal, brandColor: e.target.value })}
                  disabled={!isPrincipal}
                  placeholder="#e11d2e"
                  aria-label="Brand Color Hex"
                />
              </Field>

              <Field label="Institution Logo (PNG / JPG / WebP, max 1 MB)">
                {isPrincipal && (
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                    <label className="btn ghost sm" style={{ cursor: uploadingLogo ? 'wait' : 'pointer' }}>
                      {uploadingLogo ? 'Uploading…' : 'Upload Logo File'}
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} disabled={uploadingLogo} style={{ display: 'none' }} />
                    </label>
                    {(bVal.logoUrl || bVal.logoFileId) && (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => setBrandForm({ ...bVal, logoUrl: '', logoFileId: '' })}
                      >
                        Use Initials Only
                      </button>
                    )}
                  </div>
                )}
                <input
                  value={bVal.logoUrl}
                  onChange={(e) => setBrandForm({ ...bVal, logoUrl: e.target.value, logoFileId: '' })}
                  disabled={!isPrincipal}
                  placeholder="Or paste https://.../logo.png"
                />
              </Field>

              {isPrincipal && (
                <button type="submit" className="btn" disabled={updateBranding.isPending}>
                  {updateBranding.isPending ? 'Saving Branding…' : 'Save Branding'}
                </button>
              )}
            </form>
          </Card>

          <Card>
            <h3 style={{ margin: '0 0 12px' }}>Live Preview</h3>
            <div className="prelogin-brand" style={{ marginBottom: 14 }}>
              <SchoolLogoAvatar school={previewSchool} size={48} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{previewSchool.displayName || 'Institution Name'}</div>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  {previewSchool.tagline || `${previewSchool.shortName || s.code} · Powered by Edunoxis`}
                </div>
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--panel2)' }}>
              <small className="muted" style={{ display: 'block', marginBottom: 6 }}>Header &amp; Button Preview</small>
              <button
                type="button"
                className="btn sm"
                style={safeBrandColor(bVal.brandColor) ? { background: safeBrandColor(bVal.brandColor) } : undefined}
              >
                Sample Accent Action
              </button>
              <div className="powered-by" style={{ marginTop: 14 }}>
                {previewSchool.shortName || s.shortName || s.code} · Powered by <strong>Edunoxis</strong>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <Card style={{ maxWidth: 520 }}>
          <form onSubmit={save}>
            <Field label="Legal School Name"><input value={val.name} onChange={(e) => setForm({ ...val, name: e.target.value })} disabled={!isPrincipal} required /></Field>
            <Field label="City"><input value={val.city} onChange={(e) => setForm({ ...val, city: e.target.value })} disabled={!isPrincipal} required /></Field>
            <Field label="Academic Year (YYYY-YY)"><input value={val.academicYear} onChange={(e) => setForm({ ...val, academicYear: e.target.value })} disabled={!isPrincipal} required /></Field>
            {isPrincipal && (
              <button type="submit" className="btn" disabled={updateSettings.isPending}>
                {updateSettings.isPending ? 'Saving…' : 'Update Campus Settings'}
              </button>
            )}
          </form>
        </Card>
      )}
      {toast}
    </>
  );
}
