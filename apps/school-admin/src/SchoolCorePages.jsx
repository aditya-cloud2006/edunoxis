import { useState } from 'react';
import { Link } from 'react-router-dom';
import { examList, periodTimes, schoolInfo, subjects, weeklyAttendance } from '@school/shared';
import { TODAY, TODAY_LABEL, useErp } from '@school/store';
import {
  AttendanceMarker, Badge, Bars, Card, ConfirmModal, Field, Modal, PageHead, Stat, Table, downloadCsv, formatCurrency, useToast,
} from '@school/ui';

export function SchoolDashboard() {
  const {
    students, fees, notices, attendanceRecords, allocation, studentsOf, studentLeaves, staffLeaves, helpdesk, libraryIssues,
  } = useErp();

  const due = fees.filter((f) => f.status !== 'Paid').reduce((a, f) => a + (f.total - f.paid), 0);
  const collected = fees.reduce((a, f) => a + f.paid, 0);

  const todayRecs = attendanceRecords[TODAY] || {};
  let markedTotal = 0;
  let markedPresent = 0;
  allocation.forEach((a) => {
    const rec = todayRecs[a.cls];
    if (!rec) return;
    const list = studentsOf(a.cls);
    markedTotal += list.length;
    markedPresent += list.filter((s) => (rec[s.id] || 'Present') === 'Present').length;
  });
  const attPct = markedTotal ? Math.round((markedPresent / markedTotal) * 100) : 0;
  const pendingClasses = allocation.filter((a) => !todayRecs[a.cls]).length;
  const pendingLeaves = studentLeaves.filter((l) => l.status === 'Pending').length + staffLeaves.filter((l) => l.status === 'Pending').length;
  const openTickets = helpdesk.filter((h) => h.status === 'Open').length;
  const overdueBooks = libraryIssues.filter((l) => l.status === 'Overdue').length;

  return (
    <>
      <PageHead title={schoolInfo.name} subtitle={`Academic Session ${schoolInfo.session} · ${TODAY_LABEL}`} />
      <div className="grid g4">
        <Stat label="Total Students" value={students.length} />
        <Stat label="Today's Attendance" value={`${attPct}%`} hint={`${allocation.length - pendingClasses}/${allocation.length} classes marked`} />
        <Stat label="Fees Collected" value={formatCurrency(collected)} />
        <Stat label="Fees Pending" value={formatCurrency(due)} red />
      </div>

      <div className="grid g4" style={{ marginTop: 14 }}>
        <Link to="/attendance" className="card">
          <small>Pending Attendance</small>
          <div className="row" style={{ marginTop: 4 }}><b className="grow" style={{ fontSize: 18 }}>{pendingClasses} classes</b><span className="badge warn">Mark</span></div>
        </Link>
        <Link to="/leaves" className="card">
          <small>Pending Leaves</small>
          <div className="row" style={{ marginTop: 4 }}><b className="grow" style={{ fontSize: 18 }}>{pendingLeaves} requests</b><span className="badge warn">Review</span></div>
        </Link>
        <Link to="/messages" className="card">
          <small>Open Help Desk</small>
          <div className="row" style={{ marginTop: 4 }}><b className="grow" style={{ fontSize: 18 }}>{openTickets} tickets</b><span className="badge warn">Reply</span></div>
        </Link>
        <Link to="/library" className="card">
          <small>Overdue Books</small>
          <div className="row" style={{ marginTop: 4 }}><b className="grow" style={{ fontSize: 18 }}>{overdueBooks} books</b><span className="badge bad">Check</span></div>
        </Link>
      </div>

      <div className="grid g2" style={{ marginTop: 14 }}>
        <Card>
          <h3>Weekly Attendance Trend (%)</h3>
          <Bars data={weeklyAttendance} unit="%" />
        </Card>
        <Card>
          <div className="row" style={{ marginBottom: 6 }}>
            <h3 className="grow">Recent Notices</h3>
            <Link to="/notices" className="muted">View all →</Link>
          </div>
          {notices.slice(0, 4).map((n) => (
            <div className="list-item" key={n.id}>
              <div className="grow"><b>{n.title}</b><small>{n.date} · {n.audience}</small></div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

export function Students() {
  const { students, classes, routes, fees, examResults, actions } = useErp();
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('All');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(null);
  const [f, setF] = useState({ name: '', cls: classes[0], guardian: '', phone: '', routeId: routes[0]?.id || 1 });
  const [toast, setToast] = useToast();

  const rows = students.filter(
    (s) =>
      (cls === 'All' || s.cls === cls) &&
      (s.name + s.admNo + s.guardian + s.phone).toLowerCase().includes(q.toLowerCase())
  );

  const add = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setToast('Please enter student full name');
    actions.addStudent(f);
    setOpen(false);
    setF({ name: '', cls: classes[0], guardian: '', phone: '', routeId: routes[0]?.id || 1 });
    setToast('Student admission saved');
  };

  const openStudent = (r) => {
    setSelected({ ...r });
    setEditing(false);
  };

  const saveEdit = (e) => {
    e.preventDefault();
    if (!selected.name.trim()) return setToast('Student name is required');
    actions.updateStudent(selected.id, {
      name: selected.name.trim(),
      cls: selected.cls,
      roll: Math.max(1, Number(selected.roll) || 1),
      guardian: selected.guardian.trim(),
      phone: selected.phone.trim(),
      routeId: Number(selected.routeId) || 1,
    });
    setEditing(false);
    setToast('Student profile updated');
  };

  const selectedFee = selected && fees.find((x) => x.id === selected.id || x.student === selected.name);
  const selectedRes = selected && (examResults['Half Yearly'] || []).find((x) => x.id === selected.id);

  return (
    <>
      <PageHead title="Students" subtitle={`${rows.length} matching records`}>
        <input className="search" placeholder="Search name, adm no., or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="All">All Classes</option>
          {classes.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => {
            downloadCsv(
              'students.csv',
              ['Admission No', 'Name', 'Class', 'Roll No', 'Parent', 'Phone', 'Attendance %'],
              rows.map((r) => [r.admNo, r.name, r.cls, r.roll, r.guardian, r.phone, r.attendance])
            );
            setToast('Students CSV downloaded');
          }}
        >
          Export CSV
        </button>
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ New Admission</button>
      </PageHead>
      <Card>
        <Table
          onRowClick={openStudent}
          cols={[
            { label: 'Adm. No', key: 'admNo' },
            { label: 'Name', render: (r) => <b>{r.name}</b> },
            { label: 'Class', key: 'cls' },
            { label: 'Roll', key: 'roll', numeric: true },
            { label: 'Parent / Guardian', key: 'guardian' },
            { label: 'Phone', key: 'phone', numeric: true },
            { label: 'Attendance', render: (r) => `${r.attendance}%`, numeric: true },
            { label: '', render: (r) => <button type="button" className="btn ghost sm" onClick={(e) => { e.stopPropagation(); openStudent(r); }}>Profile</button> },
          ]}
          rows={rows}
        />
      </Card>

      {open && (
        <Modal title="New Student Admission" onClose={() => setOpen(false)}>
          <form onSubmit={add}>
            <Field label="Student Full Name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Rohan Verma" /></Field>
            <Field label="Class">
              <select value={f.cls} onChange={(e) => setF({ ...f, cls: e.target.value })}>{classes.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Parent / Guardian Name"><input value={f.guardian} onChange={(e) => setF({ ...f, guardian: e.target.value })} /></Field>
            <Field label="Parent Phone"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Bus Route">
              <select value={f.routeId} onChange={(e) => setF({ ...f, routeId: e.target.value })}>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
            <div className="row"><button type="submit" className="btn">Save Admission</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}

      {selected && (
        <Modal title={`${selected.name} · ${selected.admNo}`} onClose={() => setSelected(null)}>
          {!editing ? (
            <>
              <div className="list-item"><small className="grow">Class & Roll</small><b>{selected.cls} · Roll {selected.roll}</b></div>
              <div className="list-item"><small className="grow">Parent / Guardian</small><b>{selected.guardian}</b></div>
              <div className="list-item"><small className="grow">Phone</small><b>{selected.phone}</b></div>
              <div className="list-item"><small className="grow">Attendance</small><b>{selected.attendance}%</b></div>
              <div className="list-item"><small className="grow">Bus Route</small><b>{routes.find((r) => r.id === selected.routeId)?.name || '-'}</b></div>
              {selectedFee && <div className="list-item"><small className="grow">Fee Status</small><Badge>{selectedFee.status}</Badge></div>}
              {selectedRes && <div className="list-item"><small className="grow">Half Yearly Result</small><b>{selectedRes.pct}% ({selectedRes.grade})</b></div>}
              <div className="row" style={{ marginTop: 14 }}>
                <button type="button" className="btn sm" onClick={() => setEditing(true)}>Edit Profile</button>
                <button type="button" className="btn ghost sm" onClick={() => setConfirmWithdraw(selected)}>Withdraw</button>
                <div className="grow" />
                <button type="button" className="btn ghost sm" onClick={() => setSelected(null)}>Close</button>
              </div>
            </>
          ) : (
            <form onSubmit={saveEdit}>
              <Field label="Name"><input required value={selected.name} onChange={(e) => setSelected({ ...selected, name: e.target.value })} /></Field>
              <Field label="Class">
                <select value={selected.cls} onChange={(e) => setSelected({ ...selected, cls: e.target.value })}>
                  {classes.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Roll Number"><input type="number" min="1" value={selected.roll} onChange={(e) => setSelected({ ...selected, roll: e.target.value })} /></Field>
              <Field label="Parent / Guardian"><input value={selected.guardian} onChange={(e) => setSelected({ ...selected, guardian: e.target.value })} /></Field>
              <Field label="Phone"><input value={selected.phone} onChange={(e) => setSelected({ ...selected, phone: e.target.value })} /></Field>
              <Field label="Bus Route">
                <select value={selected.routeId || 1} onChange={(e) => setSelected({ ...selected, routeId: Number(e.target.value) })}>
                  {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
              <div className="row"><button type="submit" className="btn">Save Changes</button><button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button></div>
            </form>
          )}
        </Modal>
      )}

      {confirmWithdraw && (
        <ConfirmModal
          title="Withdraw Student"
          message={`Remove ${confirmWithdraw.name} (${confirmWithdraw.admNo}) from active school records?`}
          confirmLabel="Confirm Withdrawal"
          onConfirm={() => {
            actions.deleteStudent(confirmWithdraw.id);
            setConfirmWithdraw(null);
            setSelected(null);
            setToast('Student withdrawn from records');
          }}
          onClose={() => setConfirmWithdraw(null)}
        />
      )}
      {toast}
    </>
  );
}

export function Attendance() {
  const { classes, allocation, studentsOf, teacherName, attendanceRecords, actions } = useErp();
  const [selectedCls, setSelectedCls] = useState(classes[0]);
  const todayRec = attendanceRecords[TODAY] || {};

  const rows = allocation.map((a, ci) => {
    const list = studentsOf(a.cls);
    const rec = todayRec[a.cls];
    const absent = rec ? list.filter((s) => rec[s.id] === 'Absent').length : 0;
    const present = rec ? list.length - absent : 0;
    return {
      id: ci,
      cls: a.cls,
      teacher: teacherName(a.classTeacherId),
      total: list.length,
      present: rec ? present : '-',
      absent: rec ? absent : '-',
      marked: rec ? 'Submitted' : 'Pending',
    };
  });

  return (
    <>
      <PageHead title="Attendance" subtitle={`Daily register overview · ${TODAY_LABEL}`} />
      <Card>
        <h3 style={{ marginBottom: 8 }}>Class-wise Attendance Summary</h3>
        <Table
          onRowClick={(r) => setSelectedCls(r.cls)}
          cols={[
            { label: 'Class', render: (r) => <b>{r.cls}</b> },
            { label: 'Class Teacher', key: 'teacher' },
            { label: 'Total', key: 'total', numeric: true },
            { label: 'Present', key: 'present', numeric: true },
            { label: 'Absent', key: 'absent', numeric: true },
            { label: 'Status', render: (r) => <Badge>{r.marked}</Badge> },
          ]}
          rows={rows}
        />
      </Card>
      <h3 style={{ margin: '18px 0 10px' }}>Mark or Update Class Attendance</h3>
      <AttendanceMarker
        classList={classes}
        selectedCls={selectedCls}
        onSelectCls={setSelectedCls}
        studentsOf={studentsOf}
        attendanceRecords={attendanceRecords}
        today={TODAY}
        onSave={actions.saveAttendance}
      />
    </>
  );
}

export function Fees() {
  const { fees, classes, actions } = useErp();
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [payModal, setPayModal] = useState(null);
  const [genOpen, setGenOpen] = useState(false);
  const [genForm, setGenForm] = useState({ month: 'December 2026', amount: 4500 });
  const [receipt, setReceipt] = useState(null);
  const [toast, setToast] = useToast();

  const filtered = fees.filter(
    (f) =>
      (cls === 'All' || f.cls === cls) &&
      (statusFilter === 'All' || f.status === statusFilter) &&
      f.student.toLowerCase().includes(q.toLowerCase())
  );

  const pending = fees.filter((f) => f.status !== 'Paid').reduce((a, f) => a + (f.total - f.paid), 0);
  const collected = fees.reduce((a, f) => a + f.paid, 0);

  const openCollect = (r) => {
    setPayModal({ ...r, payAmount: r.total - r.paid, mode: 'UPI' });
  };

  const confirmCollect = (e) => {
    e.preventDefault();
    const amt = Number(payModal.payAmount);
    if (!amt || amt <= 0) return setToast('Enter a valid payment amount');
    const rcp = actions.collectFee(payModal.id, amt, payModal.mode);
    setPayModal(null);
    if (rcp) setReceipt(rcp);
    setToast('Fee payment recorded');
  };

  return (
    <>
      <PageHead title="Fee Management" subtitle="Track dues, collect payments, and issue receipts">
        <input className="search" placeholder="Search student name" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="All">All Classes</option>
          {classes.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="fit" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partial</option>
          <option value="Due">Due</option>
          <option value="Overdue">Overdue</option>
        </select>
        <button type="button" className="btn ghost sm" onClick={() => setGenOpen(true)}>+ Generate Monthly Fee</button>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Collected" value={formatCurrency(collected)} />
        <Stat label="Pending Dues" value={formatCurrency(pending)} red />
        <Stat label="Overdue Accounts" value={fees.filter((f) => f.status === 'Overdue').length} />
      </div>
      <Card>
        <Table
          cols={[
            { label: 'Student', render: (r) => <b>{r.student}</b> },
            { label: 'Class', key: 'cls' },
            { label: 'Month', key: 'month' },
            { label: 'Total', render: (r) => formatCurrency(r.total), numeric: true },
            { label: 'Paid', render: (r) => formatCurrency(r.paid), numeric: true },
            { label: 'Balance', render: (r) => formatCurrency(r.total - r.paid), numeric: true },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            {
              label: 'Actions',
              render: (r) => (
                <div className="row" style={{ gap: 6 }}>
                  {r.status !== 'Paid' && <button type="button" className="btn sm" onClick={() => openCollect(r)}>Collect</button>}
                  {r.paid > 0 && <button type="button" className="btn ghost sm" onClick={() => setReceipt(r)}>Receipt</button>}
                </div>
              ),
            },
          ]}
          rows={filtered}
        />
      </Card>

      {payModal && (
        <Modal title={`Collect Fee · ${payModal.student}`} onClose={() => setPayModal(null)}>
          <form onSubmit={confirmCollect}>
            <p className="muted" style={{ marginTop: 0 }}>
              {payModal.cls} · {payModal.month} · Outstanding: <b>{formatCurrency(payModal.total - payModal.paid)}</b>
            </p>
            <Field label="Amount (₹)">
              <input type="number" min="1" max={payModal.total - payModal.paid} value={payModal.payAmount} onChange={(e) => setPayModal({ ...payModal, payAmount: e.target.value })} />
            </Field>
            <Field label="Payment Mode">
              <select value={payModal.mode} onChange={(e) => setPayModal({ ...payModal, mode: e.target.value })}>
                <option>UPI</option><option>Cash</option><option>Card</option><option>Bank Transfer</option>
              </select>
            </Field>
            <div className="row">
              <button type="submit" className="btn">Confirm Payment</button>
              <button type="button" className="btn ghost" onClick={() => setPayModal(null)}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {genOpen && (
        <Modal title="Generate Monthly Fee Invoices" onClose={() => setGenOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!genForm.month.trim()) return setToast('Month label is required');
              actions.generateMonthlyFees(genForm.month, genForm.amount);
              setGenOpen(false);
              setToast(`Invoices generated for ${genForm.month}`);
            }}
          >
            <Field label="Billing Month"><input required value={genForm.month} onChange={(e) => setGenForm({ ...genForm, month: e.target.value })} /></Field>
            <Field label="Fee Amount per Student (₹)"><input type="number" min="100" value={genForm.amount} onChange={(e) => setGenForm({ ...genForm, amount: e.target.value })} /></Field>
            <div className="row">
              <button type="submit" className="btn">Generate Invoices</button>
              <button type="button" className="btn ghost" onClick={() => setGenOpen(false)}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {receipt && (
        <Modal title={`Fee Receipt · ${receipt.receiptNo || 'RCP'}`} onClose={() => setReceipt(null)}>
          <p><b>{schoolInfo.name}</b><br /><small>{schoolInfo.city} · Session {schoolInfo.session}</small></p>
          <div className="list-item"><small className="grow">Student</small><b>{receipt.student} ({receipt.cls})</b></div>
          <div className="list-item"><small className="grow">Billing Month</small><b>{receipt.month}</b></div>
          <div className="list-item"><small className="grow">Total Fee</small><b>{formatCurrency(receipt.total)}</b></div>
          <div className="list-item"><small className="grow">Paid Amount</small><b>{formatCurrency(receipt.paid)}</b></div>
          <div className="list-item"><small className="grow">Mode & Date</small><b>{receipt.mode || 'Cash'} · {receipt.paidDate || TODAY_LABEL}</b></div>
          <div className="row no-print" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button type="button" className="btn ghost" onClick={() => setReceipt(null)}>Close</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Results() {
  const { examResults, classes } = useErp();
  const [exam, setExam] = useState(examList[1]);
  const [cls, setCls] = useState('All');
  const [q, setQ] = useState('');
  const [card, setCard] = useState(null);
  const [toast, setToast] = useToast();

  const allRows = examResults[exam] || [];
  const rows = allRows.filter(
    (r) => (cls === 'All' || r.cls === cls) && r.student.toLowerCase().includes(q.toLowerCase())
  );
  const avgPct = rows.length ? Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length) : 0;
  const topper = rows.reduce((best, r) => (!best || r.pct > best.pct ? r : best), null);
  const passCount = rows.filter((r) => r.pct >= 33).length;

  return (
    <>
      <PageHead title="Exams & Results" subtitle="Analyze performance and generate student report cards">
        <input className="search" placeholder="Search student" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="fit" value={exam} onChange={(e) => setExam(e.target.value)}>{examList.map((x) => <option key={x}>{x}</option>)}</select>
        <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}><option value="All">All Classes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => {
            downloadCsv(
              `results-${exam.replace(/\s+/g, '-')}.csv`,
              ['Student', 'Class', ...subjects, 'Total', 'Percentage', 'Grade'],
              rows.map((r) => [r.student, r.cls, ...r.marks, r.total, `${r.pct}%`, r.grade])
            );
            setToast('Results CSV downloaded');
          }}
        >
          Export CSV
        </button>
        <button type="button" className="btn" onClick={() => (rows[0] ? setCard(rows[0]) : setToast('No student records found'))}>Report Card PDF</button>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Students" value={rows.length} />
        <Stat label="Class Average" value={`${avgPct}%`} />
        <Stat label="Pass Rate" value={`${rows.length ? Math.round((passCount / rows.length) * 100) : 0}%`} />
        <Stat label="Top Score" value={topper ? `${topper.pct}%` : '-'} hint={topper ? `${topper.student} (${topper.cls})` : ''} red />
      </div>
      <Card>
        <Table
          onRowClick={(r) => setCard(r)}
          cols={[
            { label: 'Student', render: (r) => <b>{r.student}</b> },
            { label: 'Class', key: 'cls' },
            ...subjects.map((s, i) => ({ label: s, render: (r) => r.marks[i], numeric: true })),
            { label: 'Total', key: 'total', numeric: true },
            { label: '%', render: (r) => `${r.pct}%`, numeric: true },
            { label: 'Grade', render: (r) => <span className={`badge ${r.grade === 'C' || r.grade === 'F' ? 'warn' : 'ok'}`}>{r.grade}</span> },
            { label: '', render: (r) => <button type="button" className="btn ghost sm" onClick={(e) => { e.stopPropagation(); setCard(r); }}>Report Card</button> },
          ]}
          rows={rows}
        />
      </Card>

      {card && (
        <Modal title={`Report Card · ${exam}`} onClose={() => setCard(null)} wide>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="grow">
              <b>{schoolInfo.name}</b><br />
              <small>{schoolInfo.city} · Session {schoolInfo.session}</small>
            </div>
            <span className="badge ok">{`Grade ${card.grade}`}</span>
          </div>
          <div className="list-item"><small className="grow">Student Name</small><b>{card.student}</b></div>
          <div className="list-item"><small className="grow">Class</small><b>{card.cls}</b></div>
          <div style={{ margin: '12px 0' }}>
            {subjects.map((s, i) => (
              <div key={s} style={{ marginBottom: 8 }}>
                <div className="row"><span className="grow">{s}</span><b>{card.marks[i]} / 100</b></div>
                <div className="progress"><i style={{ width: `${card.marks[i]}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="list-item"><small className="grow">Aggregate Marks</small><b>{card.total} / {subjects.length * 100} ({card.pct}%)</b></div>
          <div className="row no-print" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button type="button" className="btn ghost" onClick={() => setCard(null)}>Close</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Timetable() {
  const { classes, getTimetable, actions } = useErp();
  const [cls, setCls] = useState(classes[0]);
  const [editMode, setEditMode] = useState(false);
  const [toast, setToast] = useToast();
  const tt = getTimetable(cls);

  return (
    <>
      <PageHead title="Timetable" subtitle="Weekly class schedule synced with Teacher and Student portals">
        <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}>{classes.map((c) => <option key={c}>{c}</option>)}</select>
        <button
          type="button"
          className={`btn ${editMode ? '' : 'ghost'}`}
          onClick={() => {
            if (editMode) setToast('Timetable saved');
            setEditMode(!editMode);
          }}
        >
          {editMode ? '✔ Done Editing' : '✎ Edit Timetable'}
        </button>
      </PageHead>
      <Card>
        <div className="tablewrap">
          <table className="tt">
            <thead>
              <tr><th>Day</th>{periodTimes.map((t, i) => <th key={t}>P{i + 1} · {t}</th>)}</tr>
            </thead>
            <tbody>
              {tt.map((d) => (
                <tr key={d.day}>
                  <td><b>{d.day}</b></td>
                  {d.periods.map((p) => (
                    <td key={p.time}>
                      {editMode ? (
                        <select
                          value={p.subject}
                          onChange={(e) => actions.updateTimetableCell(cls, d.day, p.time, e.target.value)}
                          style={{ minWidth: 120 }}
                        >
                          {subjects.map((sub) => <option key={sub}>{sub}</option>)}
                        </select>
                      ) : (
                        <>{p.subject}<small>{p.teacher}</small></>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {toast}
    </>
  );
}
