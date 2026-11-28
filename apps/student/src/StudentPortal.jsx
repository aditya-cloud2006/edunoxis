import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Stat,
  Table,
  formatCurrency,
  getSchoolDisplayName,
  getSchoolLabels,
  launchFeeCheckout,
  useToast,
} from '@school/ui';
import { TODAY, usePortalAuth } from '@school/store';

function StudentHome() {
  const { client, school } = usePortalAuth();
  const labels = getSchoolLabels(school);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'overview'],
    queryFn: () => client.get('/api/v1/student/overview'),
  });

  if (isLoading) return <LoadingState label="Loading student overview…" rows={5} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const st = data?.student || {};
  const notices = data?.notices || [];
  const timetable = data?.timetable || [];

  return (
    <>
      <PageHead
        title={`${st.name || 'Student'} (${st.cls?.name || ''})`}
        subtitle={`${getSchoolDisplayName(school, '')} · Adm No: ${st.admNo || '—'} · Roll #${st.roll ?? '—'} · ${labels.unitTeacher}: ${st.cls?.classTeacher?.name || '—'}`}
      />
      {/* No fee figures displayed on Home overview; Fees have their dedicated screen */}
      <div className="kpis">
        <Stat label="Attendance" value={`${st.attendancePct ?? 0}%`} hint="Current academic term" />
        <Stat label="Pending Homework" value={data?.pendingHomeworkCount ?? 0} hint="Tasks awaiting submission" />
        <Stat label="Bus Route" value={st.route?.name || 'Self'} hint={st.route?.busNumber || 'No bus assigned'} />
        <Stat label="Guardian" value={st.guardianName || '—'} hint={st.guardianPhone || ''} />
      </div>

      <div className="grid2">
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>School Notices</h3>
          {!notices.length ? (
            <p className="muted">No notices posted.</p>
          ) : (
            notices.map((n) => (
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

        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Class Timetable</h3>
          {!timetable.length ? (
            <p className="muted">No timetable published for your section yet.</p>
          ) : (
            timetable.slice(0, 8).map((sl) => (
              <div className="list-item" key={sl.id}>
                <div className="grow">
                  <b>{sl.day} · {sl.time} — {sl.subject}</b>
                  <small className="muted">{sl.teacher?.name || 'Faculty'}</small>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>
    </>
  );
}

function StudentAttendance() {
  const { client } = usePortalAuth();
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'attendance', page],
    queryFn: () => client.get('/api/v1/student/attendance', { query: { page, limit: 60 } }),
  });

  if (isLoading) return <LoadingState label="Loading attendance history…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const records = data?.records || [];

  return (
    <>
      <PageHead title="Attendance Log" subtitle="Daily recorded presence & absence" />
      {!records.length ? (
        <EmptyState title="No attendance entries recorded yet" />
      ) : (
        <Card>
          <Table
            pageSize={30}
            cols={[
              { key: 'date', label: 'Date' },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            ]}
            rows={records}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
    </>
  );
}

function StudentFees() {
  const { client, user, school } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [payingId, setPayingId] = useState('');
  const [receiptModal, setReceiptModal] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'fees', page],
    queryFn: () => client.get('/api/v1/student/fees', { query: { page, limit: 25 } }),
  });

  const handlePayOnline = async (fee) => {
    setPayingId(fee.id);
    try {
      const outcome = await launchFeeCheckout({
        client,
        feeId: fee.id,
        studentName: user?.student?.name || user?.name,
        schoolName: school?.name,
        description: `${fee.month} Fee Invoice`,
      });
      if (outcome.cancelled) {
        show('Payment cancelled');
      } else {
        await qc.invalidateQueries({ queryKey: ['student', 'fees'] });
        show(`Paid! Receipt ${outcome.verified?.receiptNo || ''}`);
      }
    } catch (err) {
      show(err?.message || 'Online payment could not complete');
    } finally {
      setPayingId('');
    }
  };

  if (isLoading) return <LoadingState label="Loading fee invoices…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const fees = data?.fees || [];
  const onlineEnabled = Boolean(data?.onlinePaymentsEnabled);
  const isDemo = Boolean(import.meta.env?.VITE_DEMO === 'true');
  const totalDue = fees.reduce((s, f) => s + Math.max(0, f.total - f.paid), 0);
  const totalPaid = fees.reduce((s, f) => s + Number(f.paid || 0), 0);

  return (
    <>
      <PageHead title="Fee Dues & Receipts" subtitle="Server-verified payments and downloadable receipts" />
      {isDemo && !onlineEnabled && (
        <div className="banner-warn" style={{ marginBottom: 12 }}>
          Online payments are disabled in this demo (Razorpay test keys not set on API). Offline receipts and fee ledgers still work.
        </div>
      )}
      <div className="kpis">
        <Stat label="Pending Dues" value={formatCurrency(totalDue)} red={totalDue > 0} />
        <Stat label="Total Paid" value={formatCurrency(totalPaid)} />
      </div>

      {!fees.length ? (
        <EmptyState title="No fee invoices issued yet" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'month', label: 'Month' },
              { key: 'total', label: 'Total', render: (r) => formatCurrency(r.total) },
              { key: 'paid', label: 'Paid', render: (r) => formatCurrency(r.paid) },
              { key: 'bal', label: 'Balance', render: (r) => formatCurrency(Math.max(0, r.total - r.paid)) },
              { key: 'dueDate', label: 'Due Date' },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              {
                key: 'act',
                label: 'Action',
                render: (r) => {
                  const due = Math.max(0, r.total - r.paid);
                  return (
                    <div className="row" style={{ gap: 6 }}>
                      {due > 0 && onlineEnabled && (
                        <button type="button" className="btn sm" disabled={payingId === r.id} onClick={() => handlePayOnline(r)}>
                          {payingId === r.id ? 'Opening…' : 'Pay Online'}
                        </button>
                      )}
                      {due > 0 && !onlineEnabled && <small className="muted">{isDemo ? 'Disabled in demo' : 'Pay at Office'}</small>}
                      {(r.payments || []).length > 0 && (
                        <button type="button" className="btn ghost sm" onClick={() => setReceiptModal(r)}>Receipts</button>
                      )}
                    </div>
                  );
                },
              },
            ]}
            rows={fees}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}

      {receiptModal && (
        <Modal title={`Receipts — ${receiptModal.month}`} onClose={() => setReceiptModal(null)}>
          {(receiptModal.payments || []).map((pm) => (
            <div className="list-item" key={pm.receiptNo}>
              <div className="grow">
                <b>{pm.receiptNo}</b>
                <small className="muted">{pm.mode} · {new Date(pm.createdAt).toLocaleString('en-IN')}</small>
              </div>
              <strong>{formatCurrency(pm.amount)}</strong>
            </div>
          ))}
          <div className="row no-print" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
            <button type="button" className="btn ghost sm" onClick={() => window.print()}>Print Receipt</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}

function StudentHomework() {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'homework', page],
    queryFn: () => client.get('/api/v1/student/homework', { query: { page, limit: 25 } }),
  });

  const submitMut = useMutation({
    mutationFn: (id) => client.post(`/api/v1/student/homework/${id}/submit`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['student', 'homework'] });
      qc.invalidateQueries({ queryKey: ['student', 'overview'] });
    },
  });

  if (isLoading) return <LoadingState label="Loading homework…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const list = data?.homework || [];

  return (
    <>
      <PageHead title="Homework & Assignments" subtitle="View tasks and mark completed" />
      {!list.length ? <EmptyState title="No assignments posted for your class" /> : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'title', label: 'Assignment' },
              { key: 'subject', label: 'Subject' },
              { key: 'teacher', label: 'Teacher', render: (r) => r.teacher?.name || '—' },
              { key: 'dueDate', label: 'Due Date' },
              {
                key: 'status',
                label: 'Status',
                render: (r) => r.submittedByMe ? <Badge>SUBMITTED</Badge> : <button type="button" className="btn sm" onClick={() => submitMut.mutateAsync(r.id).then(() => show('Marked submitted')).catch((e) => show(e.message))}>Mark Done</button>,
              },
            ]}
            rows={list}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
      {toast}
    </>
  );
}

function StudentResults() {
  const { client } = usePortalAuth();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'results'],
    queryFn: () => client.get('/api/v1/student/results'),
  });

  if (isLoading) return <LoadingState label="Loading report cards…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const results = data?.results || [];

  return (
    <>
      <PageHead title="Exam Report Cards" subtitle="Subject-wise verified scores across terms" />
      {!results.length ? <EmptyState title="No exam results published yet" /> : (
        <div style={{ display: 'grid', gap: 16 }}>
          {results.map((ex) => (
            <Card key={`${ex.academicYear}-${ex.examName}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>{ex.examName} ({ex.academicYear})</h3>
                <Badge>{ex.total}/{ex.max} · {ex.pct}%</Badge>
              </div>
              <Table
                pageSize={30}
                cols={[
                  { key: 'subject', label: 'Subject' },
                  { key: 'score', label: 'Score' },
                  { key: 'maxScore', label: 'Max' },
                ]}
                rows={ex.subjects || []}
              />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function StudentDiary() {
  const { client } = usePortalAuth();
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'diary', page],
    queryFn: () => client.get('/api/v1/student/diary', { query: { page, limit: 25 } }),
  });

  if (isLoading) return <LoadingState label="Loading diary entries…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const diary = data?.diary || [];

  return (
    <>
      <PageHead title="Class Diary" subtitle="Teacher notes and remarks" />
      {!diary.length ? <EmptyState title="No diary notes posted" /> : (
        <Card>
          {diary.map((d) => (
            <div className="list-item" key={d.id}>
              <div className="grow">
                <b>{d.subject} · {d.toLabel}</b>
                <small className="muted">{d.text} — {d.teacher?.name || 'Teacher'}</small>
              </div>
            </div>
          ))}
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
    </>
  );
}

function StudentMore() {
  const { client } = usePortalAuth();
  const qc = useQueryClient();
  const [toast, show] = useToast();
  const [tab, setTab] = useState('leaves');
  const [leaveForm, setLeaveForm] = useState({ fromDate: TODAY, toDate: TODAY, reason: '' });
  const [ticketMsg, setTicketMsg] = useState('');

  const ov = useQuery({ queryKey: ['student', 'overview'], queryFn: () => client.get('/api/v1/student/overview') });
  const leaves = useQuery({ queryKey: ['student', 'leaves'], queryFn: () => client.get('/api/v1/student/leaves') });
  const library = useQuery({ queryKey: ['student', 'library'], queryFn: () => client.get('/api/v1/student/library') });
  const events = useQuery({ queryKey: ['student', 'events'], queryFn: () => client.get('/api/v1/student/events') });
  const helpdesk = useQuery({ queryKey: ['student', 'helpdesk'], queryFn: () => client.get('/api/v1/student/helpdesk') });

  const applyLeave = useMutation({
    mutationFn: (b) => client.post('/api/v1/student/leaves', b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'leaves'] }),
  });
  const createTicket = useMutation({
    mutationFn: (b) => client.post('/api/v1/student/helpdesk', b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'helpdesk'] }),
  });

  const route = ov.data?.student?.route;

  return (
    <>
      <PageHead title="Campus Services" subtitle="Leaves, transport, library, events, and support" />
      <div className="pills">
        {[
          ['leaves', 'Leave Requests'],
          ['transport', 'Transport'],
          ['library', 'Library Books'],
          ['events', 'Calendar'],
          ['helpdesk', 'Help Desk'],
        ].map(([k, lbl]) => (
          <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{lbl}</button>
        ))}
      </div>

      {tab === 'leaves' && (
        <div className="grid2">
          <Card>
            <h3 style={{ margin: '0 0 12px' }}>Request Student Leave</h3>
            <form onSubmit={(e) => { e.preventDefault(); applyLeave.mutateAsync(leaveForm).then(() => { setLeaveForm({ fromDate: TODAY, toDate: TODAY, reason: '' }); show('Leave requested'); }).catch((err) => show(err.message)); }}>
              <div className="row" style={{ gap: 10 }}>
                <Field label="From"><input type="date" value={leaveForm.fromDate} onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })} required /></Field>
                <Field label="To"><input type="date" value={leaveForm.toDate} onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })} required /></Field>
              </div>
              <Field label="Reason"><textarea rows={3} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} required /></Field>
              <button type="submit" className="btn">Submit Leave</button>
            </form>
          </Card>
          <Card>
            <h3 style={{ margin: '0 0 12px' }}>Leave Status</h3>
            {(leaves.data?.leaves || []).map((l) => (
              <div className="list-item" key={l.id}>
                <div className="grow"><b>{l.fromDate} → {l.toDate}</b><small className="muted">{l.reason}</small></div>
                <Badge>{l.status}</Badge>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'transport' && (
        <Card>
          {!route ? <EmptyState title="No bus route assigned" /> : (
            <div>
              <h3 style={{ marginTop: 0 }}>{route.name} ({route.busNumber})</h3>
              <p className="muted">Driver: {route.driverName || '—'} · {route.driverPhone || '—'}</p>
              <p>Timings: Pickup {route.pickupTime || '—'} / Drop {route.dropTime || '—'}</p>
              <p>Stops: {(route.stops || []).join(' → ') || '—'}</p>
            </div>
          )}
        </Card>
      )}

      {tab === 'library' && (
        <Card>
          {!(library.data?.issues || []).length ? <EmptyState title="No library books issued" /> : (
            (library.data?.issues || []).map((is) => (
              <div className="list-item" key={is.id}>
                <div className="grow"><b>{is.book?.title}</b><small className="muted">Due: {is.dueDate}</small></div>
                <Badge>{is.status}</Badge>
              </div>
            ))
          )}
        </Card>
      )}

      {tab === 'events' && (
        <Card>
          {!(events.data?.events || []).length ? <EmptyState title="No upcoming campus events" /> : (
            (events.data?.events || []).map((ev) => (
              <div className="list-item" key={ev.id}>
                <div className="grow"><b>{ev.title}</b><small className="muted">{ev.date}</small></div>
                <Badge>{ev.type}</Badge>
              </div>
            ))
          )}
        </Card>
      )}

      {tab === 'helpdesk' && (
        <div className="grid2">
          <Card>
            <h3 style={{ margin: '0 0 12px' }}>Raise Inquiry to School Office</h3>
            <form onSubmit={(e) => { e.preventDefault(); createTicket.mutateAsync({ message: ticketMsg.trim() }).then(() => { setTicketMsg(''); show('Ticket sent'); }).catch((err) => show(err.message)); }}>
              <Field label="Message"><textarea rows={3} value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} required /></Field>
              <button type="submit" className="btn">Send Message</button>
            </form>
          </Card>
          <Card>
            <h3 style={{ margin: '0 0 12px' }}>Past Tickets</h3>
            {(helpdesk.data?.tickets || []).map((t) => (
              <div className="list-item" key={t.id}>
                <div className="grow">
                  <b>{t.message}</b>
                  {t.reply && <small className="muted">Office Reply: {t.reply}</small>}
                </div>
                <Badge>{t.status}</Badge>
              </div>
            ))}
          </Card>
        </div>
      )}
      {toast}
    </>
  );
}

export default function StudentPortal() {
  return (
    <Routes>
      <Route index element={<StudentHome />} />
      <Route path="attendance" element={<StudentAttendance />} />
      <Route path="fees" element={<StudentFees />} />
      <Route path="homework" element={<StudentHomework />} />
      <Route path="results" element={<StudentResults />} />
      <Route path="diary" element={<StudentDiary />} />
      <Route path="more" element={<StudentMore />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
