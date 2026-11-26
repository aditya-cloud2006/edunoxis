import { useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { days, examList, schoolInfo, subjects } from '@school/shared';
import { TODAY, TODAY_LABEL, useErp } from '@school/store';
import {
  AdminLayout, Badge, Card, ConfirmModal, Field, GoogleSignInButton, Modal, PageHead, Stat, Table, ThemeToggle, consumeSsoLaunchHash, formatCurrency, postApiJson, useToast,
} from '@school/ui';

const getSavedStudentId = () => {
  try { return Number(localStorage.getItem('studentId')) || 0; } catch { return 0; }
};

function useChild() {
  const { students, allocation, fees, examResults, getTimetable } = useErp();
  const savedId = getSavedStudentId();
  const child = students.find((s) => s.id === savedId) || students.find((s) => s.cls === 'Class 6-A') || students[0];
  const myClass = allocation.find((a) => a.cls === child.cls) || allocation[0];
  const myFee = fees.find((f) => f.id === child.id || f.student === child.name) || {
    id: child.id, student: child.name, cls: child.cls, month: 'November 2026', total: 4500, paid: 0, status: 'Due', due: '10 Nov 2026',
  };
  const myTimetable = getTimetable(child.cls);
  const getResult = (exam) => (examResults[exam] || []).find((r) => r.id === child.id) || { marks: subjects.map(() => 0), total: 0, pct: 0, grade: 'C' };
  return { child, myClass, myFee, myTimetable, getResult };
}

const studentNav = [
  { to: '', label: 'Dashboard', icon: '▣' },
  { to: 'attendance', label: 'Attendance', icon: '✔' },
  { to: 'fees', label: 'Fees & Receipts', icon: '₹' },
  { to: 'homework', label: 'Homework', icon: '✎' },
  { to: 'results', label: 'Exam Results', icon: '★' },
  { to: 'timetable', label: 'Timetable', icon: '▦' },
  { to: 'diary', label: 'Teacher Diary', icon: '☰' },
  { to: 'leave', label: 'Leave Requests', icon: '⌂' },
  { to: 'transport', label: 'Transport', icon: '▶' },
  { to: 'library', label: 'Library', icon: '❏' },
  { to: 'events', label: 'Events & Holidays', icon: '◷' },
  { to: 'messages', label: 'Help Desk', icon: '?' },
  { to: 'notices', label: 'Notices', icon: '✉' },
  { to: 'profile', label: 'Profile', icon: '☺' },
];

function StudentLogin({ onLogin }) {
  const { students } = useErp();
  const demoStudents = [students[5], students[0], students[17]].filter(Boolean);
  const [schoolCode, setSchoolCode] = useState('SVM-01');
  const [phone, setPhone] = useState(demoStudents[0]?.phone || '');
  const [otp, setOtp] = useState('1234');
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleContinue = async (e) => {
    e.preventDefault();
    setErr('');
    if (step === 0) {
      if (phone.trim().length < 5) {
        setErr('Please enter a valid mobile number');
        return;
      }
      setBusy(true);
      try {
        const data = await postApiJson('/public/auth/otp/send', {
          schoolCode: schoolCode.trim() || 'SVM-01',
          phone: phone.trim(),
        });
        if (data?.demoOtp) setOtp(data.demoOtp);
      } catch (apiErr) {
        if (apiErr.status) {
          setErr(apiErr.message);
          setBusy(false);
          return;
        }
      }
      setBusy(false);
      setStep(1);
      return;
    }

    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/login/student', {
        schoolCode: schoolCode.trim() || 'SVM-01',
        phone: phone.trim(),
        otp: otp.trim(),
      });
      try { if (data.token) localStorage.setItem('school_erp_token', data.token); } catch {}
      const matched = students.find((s) => s.phone === phone.trim() || s.admNo === data.student?.admNo) || demoStudents[0];
      setBusy(false);
      onLogin(matched.id);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    if (otp.trim() !== '1234') {
      setErr('Invalid OTP. Use demo OTP: 1234');
      return;
    }
    const matched = students.find((s) => s.phone === phone.trim()) || demoStudents[0];
    onLogin(matched.id);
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
      const matched = students.find((s) => s.admNo === data.student?.admNo) || demoStudents[0];
      onLogin(matched.id);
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
        <form onSubmit={handleContinue} style={{ width: 'min(380px, 84vw)', textAlign: 'left' }}>
          <h2 style={{ marginBottom: 4 }}>
            Student &amp; Parent <span style={{ color: 'var(--red)' }}>Portal</span>
          </h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {schoolInfo.name} · Sign in with your mobile number or Google account.
          </p>
          <div style={{ marginBottom: 12 }}>
            <small className="muted">Quick Demo Student:</small>
            <div className="pills" style={{ marginTop: 6, marginBottom: 0 }}>
              {demoStudents.map((s) => (
                <button type="button" key={s.id} className={phone === s.phone ? 'on' : ''} onClick={() => { setPhone(s.phone); setErr(''); }}>
                  {s.name} ({s.cls})
                </button>
              ))}
            </div>
          </div>
          <Field label="School Code">
            <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-01" />
          </Field>
          <Field label="Registered Mobile Number">
            <input required value={phone} onChange={(e) => { setPhone(e.target.value); setErr(''); }} />
          </Field>
          {step === 1 && (
            <Field label="Verification OTP (Demo: 1234)">
              <input required value={otp} onChange={(e) => { setOtp(e.target.value); setErr(''); }} />
            </Field>
          )}
          {err && <div className="error-text">{err}</div>}
          <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Please wait...' : step === 0 ? 'Send OTP' : 'Sign In'}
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

function StudentShell({ onLogout }) {
  const { actions } = useErp();
  const { child } = useChild();
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useToast();

  return (
    <>
      <AdminLayout
        brand={schoolInfo.name}
        sub={`${child.name} · ${child.cls}`}
        nav={studentNav}
        base=""
        user={child.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}
        backTo={null}
        onLogout={onLogout}
        footerAction={
          <button type="button" className="btn ghost sm" onClick={() => setConfirmReset(true)}>
            ↺ Reset Demo Data
          </button>
        }
      />
      {confirmReset && (
        <ConfirmModal
          title="Reset Demo Data"
          message="Restore all student, fee, homework, attendance, and diary records to the initial demo state?"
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

function Home() {
  const { assignments, notices } = useErp();
  const { child, myTimetable } = useChild();
  const today = (myTimetable[2] || myTimetable[0]).periods;
  const pendingHw = assignments.filter(
    (a) => a.cls === child.cls && a.status !== 'Submitted' && !(a.submittedBy || []).includes(child.id)
  ).length;
  const visibleNotices = notices.filter((n) => n.audience !== 'Staff');

  return (
    <>
      <PageHead title={`Welcome, ${child.guardian}`} subtitle={`Student overview for ${child.name} · ${child.cls} (Roll ${child.roll})`}>
        <Link className="btn ghost sm" to="/profile">View Profile</Link>
      </PageHead>

      <div className="grid g4">
        <Stat label="Attendance" value={`${child.attendance}%`} />
        <Stat label="Pending Homework" value={pendingHw} red={pendingHw > 0} />
        <Stat label="Class" value={child.cls} />
        <Stat label="Roll Number" value={child.roll} />
      </div>

      <div className="grid g2" style={{ marginTop: 14 }}>
        <Card>
          <div className="row" style={{ marginBottom: 8 }}>
            <h3 className="grow">Today&apos;s Classes</h3>
            <Link to="/timetable" className="muted">Full schedule →</Link>
          </div>
          {today.slice(0, 4).map((p, i) => (
            <div className="list-item" key={p.time}>
              <small>P{i + 1} · {p.time}</small>
              <div className="grow"><b>{p.subject}</b><small>{p.teacher}</small></div>
            </div>
          ))}
        </Card>

        <Card>
          <div className="row" style={{ marginBottom: 8 }}>
            <h3 className="grow">School Notices</h3>
            <Link to="/notices" className="muted">View all →</Link>
          </div>
          {visibleNotices.slice(0, 4).map((n) => (
            <div className="list-item" key={n.id}>
              <div className="grow"><b>{n.title}</b><small>{n.date}</small></div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

function Attendance() {
  const { attendanceRecords } = useErp();
  const { child } = useChild();
  const todayStatus = attendanceRecords[TODAY]?.[child.cls]?.[child.id] || 'Present';
  const baseAbsent = [5, 12, 19];
  const absent = todayStatus === 'Absent' ? [...baseAbsent, 25] : baseAbsent;

  const cells = [];
  for (let d = 1; d <= 30; d++) {
    const sunday = (d - 1) % 7 === 0;
    const cls = sunday ? 'off' : d > 25 ? '' : absent.includes(d) ? 'a' : 'p';
    cells.push(<div key={d} className={cls}>{d}</div>);
  }
  const presentDays = 21 - absent.length;

  return (
    <>
      <PageHead title="Attendance · November 2026" subtitle={`Today (${TODAY_LABEL}): ${todayStatus}`}>
        <Link className="btn ghost sm" to="/leave">Apply for Leave</Link>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Present Days" value={`${presentDays} days`} />
        <Stat label="Absent Days" value={`${absent.length} days`} red />
        <Stat label="Overall Attendance" value={`${child.attendance}%`} />
      </div>
      <Card>
        <div className="row" style={{ marginBottom: 12 }}>
          <b className="grow">Monthly Register</b>
          <Badge>{todayStatus}</Badge>
        </div>
        <div className="cal" style={{ maxWidth: 520 }}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x, i) => <div className="h" key={i}>{x}</div>)}
          {cells}
        </div>
        <p style={{ marginBottom: 0 }}><small>Red = Absent · Outlined = Present · Dimmed = Holiday</small></p>
      </Card>
    </>
  );
}

function Fees() {
  const { actions } = useErp();
  const { child, myFee } = useChild();
  const [payOpen, setPayOpen] = useState(false);
  const [mode, setMode] = useState('UPI');
  const [receipt, setReceipt] = useState(null);
  const [toast, setToast] = useToast();

  const due = myFee.total - myFee.paid;
  const isPaid = myFee.status === 'Paid' || due <= 0;
  const history = [
    ['October 2026', 4500, 'UPI', 'RCP-2491'],
    ['September 2026', 4500, 'Card', 'RCP-2380'],
    ['August 2026', 4500, 'UPI', 'RCP-2214'],
  ];

  const payNow = () => {
    const rcp = actions.collectFee(myFee.id, due, mode);
    setPayOpen(false);
    if (rcp) setReceipt(rcp);
    setToast('Fee payment successful');
  };

  return (
    <>
      <PageHead title="Fees & Receipts" subtitle={`${child.name} · ${child.cls}`}>
        {!isPaid && <button type="button" className="btn" onClick={() => setPayOpen(true)}>Pay Now (UPI / Card)</button>}
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Current Cycle" value={myFee.month} />
        <Stat label="Total Fee" value={formatCurrency(myFee.total)} />
        <Stat label="Amount Paid" value={formatCurrency(myFee.paid)} />
        <Stat label="Balance Due" value={isPaid ? '₹0' : formatCurrency(due)} red={!isPaid} />
      </div>
      <Card>
        <h3 style={{ marginBottom: 8 }}>Payment History</h3>
        {myFee.paid > 0 && (
          <div className="list-item" style={{ cursor: 'pointer' }} onClick={() => setReceipt(myFee)}>
            <div className="grow"><b>{myFee.month}</b><small>{formatCurrency(myFee.paid)} · View Receipt</small></div>
            <Badge>{myFee.status}</Badge>
          </div>
        )}
        {history.map(([m, a, md, no]) => (
          <div
            className="list-item"
            key={m}
            style={{ cursor: 'pointer' }}
            onClick={() => setReceipt({ student: child.name, cls: child.cls, month: m, total: a, paid: a, mode: md, receiptNo: no, paidDate: m })}
          >
            <div className="grow"><b>{m}</b><small>{formatCurrency(a)} · Receipt PDF</small></div>
            <Badge>Paid</Badge>
          </div>
        ))}
      </Card>

      {payOpen && (
        <Modal title="Online Fee Payment" onClose={() => setPayOpen(false)}>
          <p className="muted" style={{ marginTop: 0 }}>{child.name} ({child.cls}) · Payable: <b>{formatCurrency(due)}</b></p>
          <Field label="Payment Method">
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option>UPI</option><option>Debit / Credit Card</option><option>NetBanking</option>
            </select>
          </Field>
          <div className="row">
            <button type="button" className="btn" onClick={payNow}>Pay {formatCurrency(due)}</button>
            <button type="button" className="btn ghost" onClick={() => setPayOpen(false)}>Cancel</button>
          </div>
        </Modal>
      )}

      {receipt && (
        <Modal title={`Receipt · ${receipt.receiptNo || 'RCP'}`} onClose={() => setReceipt(null)}>
          <p><b>{schoolInfo.name}</b><br /><small>{schoolInfo.city}</small></p>
          <div className="list-item"><small className="grow">Student</small><b>{receipt.student} ({receipt.cls})</b></div>
          <div className="list-item"><small className="grow">Month</small><b>{receipt.month}</b></div>
          <div className="list-item"><small className="grow">Paid</small><b>{formatCurrency(receipt.paid)}</b></div>
          <div className="list-item"><small className="grow">Mode</small><b>{receipt.mode || 'UPI'}</b></div>
          <div className="row no-print" style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button type="button" className="btn ghost" onClick={() => setReceipt(null)}>Close</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}

function Homework() {
  const { assignments, teacherName, actions } = useErp();
  const { child } = useChild();
  const [toast, setToast] = useToast();
  const list = assignments.filter((a) => a.cls === child.cls);

  return (
    <>
      <PageHead title="Homework" subtitle={`${child.cls} assignments`} />
      {list.length === 0 && <Card><small className="muted">No homework assigned right now.</small></Card>}
      <div className="grid g2">
        {list.map((a) => {
          const done = a.status === 'Submitted' || (a.submittedBy || []).includes(child.id);
          return (
            <Card key={a.id}>
              <div className="row"><b className="grow">{a.title}</b><Badge>{done ? 'Submitted' : 'Pending'}</Badge></div>
              <p className="muted" style={{ margin: '6px 0 10px' }}>{a.subject} · {teacherName(a.teacherId)} · Due {a.due}</p>
              {!done && (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    actions.submitHomework(a.id, child.id);
                    setToast('Homework submitted');
                  }}
                >
                  Upload &amp; Submit
                </button>
              )}
            </Card>
          );
        })}
      </div>
      {toast}
    </>
  );
}

function Results() {
  const { child, getResult } = useChild();
  const [exam, setExam] = useState(examList[1]);
  const [showCard, setShowCard] = useState(false);
  const myResult = getResult(exam);

  return (
    <>
      <PageHead title="Exam Results">
        <select className="fit" value={exam} onChange={(e) => setExam(e.target.value)}>
          {examList.map((e) => <option key={e}>{e}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => setShowCard(true)}>Report Card PDF</button>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Examination" value={exam} />
        <Stat label="Percentage" value={`${myResult.pct}%`} red />
        <Stat label="Grade" value={myResult.grade} />
        <Stat label="Total Marks" value={`${myResult.total}/${subjects.length * 100}`} />
      </div>
      <Card>
        {subjects.map((s, i) => (
          <div key={s} style={{ marginBottom: 12 }}>
            <div className="row"><span className="grow">{s}</span><b>{myResult.marks[i]}/100</b></div>
            <div className="progress"><i style={{ width: `${myResult.marks[i]}%` }} /></div>
          </div>
        ))}
      </Card>
      {showCard && (
        <Modal title={`Report Card · ${exam}`} onClose={() => setShowCard(false)}>
          <p><b>{schoolInfo.name}</b><br /><small>{child.name} · {child.cls} · Roll {child.roll}</small></p>
          {subjects.map((s, i) => (
            <div className="list-item" key={s}><span className="grow">{s}</span><b>{myResult.marks[i]}/100</b></div>
          ))}
          <div className="list-item"><b className="grow">Total ({myResult.pct}%)</b><b>Grade {myResult.grade}</b></div>
          <div className="row no-print" style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button type="button" className="btn ghost" onClick={() => setShowCard(false)}>Close</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Timetable() {
  const { myTimetable, child } = useChild();
  const [d, setD] = useState('Wed');
  const day = myTimetable.find((x) => x.day === d) || myTimetable[0];
  return (
    <>
      <PageHead title="Timetable" subtitle={child.cls}>
        <div className="pills" style={{ marginBottom: 0 }}>
          {days.map((x) => <button type="button" key={x} className={d === x ? 'on' : ''} onClick={() => setD(x)}>{x}</button>)}
        </div>
      </PageHead>
      <Card>
        {day.periods.map((p, i) => (
          <div className="list-item" key={p.time}>
            <small>P{i + 1} · {p.time}</small>
            <div className="grow"><b>{p.subject}</b><small>{p.teacher}</small></div>
          </div>
        ))}
      </Card>
    </>
  );
}

function Diary() {
  const { diary, teacherName } = useErp();
  const { child } = useChild();
  const entries = diary.filter((e) => e.cls === child.cls && (!e.toStudentId || e.toStudentId === child.id));
  return (
    <>
      <PageHead title="Teacher Diary" subtitle={`Notes for ${child.cls}`} />
      {entries.length === 0 && <Card><small className="muted">No diary notes yet.</small></Card>}
      <div className="grid g2">
        {entries.map((e) => (
          <Card key={e.id}>
            <div className="row"><b className="grow">{teacherName(e.teacherId)}</b><span className="badge">{e.subject}</span></div>
            <p style={{ margin: '8px 0' }}>{e.text}</p>
            <small>{e.date}</small>
          </Card>
        ))}
      </div>
    </>
  );
}

function Leave() {
  const { studentLeaves, actions } = useErp();
  const { child } = useChild();
  const [f, setF] = useState({ from: '', to: '', reason: '' });
  const [toast, setToast] = useToast();
  const list = studentLeaves.filter((l) => l.student === child.name);

  const apply = (e) => {
    e.preventDefault();
    if (!f.from || !f.reason.trim()) return setToast('Start date and reason are required');
    actions.applyStudentLeave({ student: child.name, cls: child.cls, from: f.from, to: f.to || f.from, reason: f.reason });
    setF({ from: '', to: '', reason: '' });
    setToast('Leave application sent to Class Teacher');
  };

  return (
    <>
      <PageHead title="Leave Requests" />
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Apply for Leave</h3>
          <form onSubmit={apply}>
            <Field label="From Date"><input required type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
            <Field label="To Date"><input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            <Field label="Reason"><textarea required rows={3} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="State reason for absence..." /></Field>
            <button type="submit" className="btn">Submit Leave Request</button>
          </form>
        </Card>
        <Card>
          <h3>Leave History</h3>
          {list.length === 0 && <small className="muted">No leave requests yet.</small>}
          {list.map((l) => <div className="list-item" key={l.id}><div className="grow"><b>{l.from} to {l.to}</b><small>{l.reason}</small></div><Badge>{l.status}</Badge></div>)}
        </Card>
      </div>
      {toast}
    </>
  );
}

function Transport() {
  const { routes } = useErp();
  const { child } = useChild();
  const r = routes.find((x) => x.id === child.routeId) || routes[0];
  if (!r) return <><PageHead title="School Transport" /><Card><small className="muted">No bus route assigned.</small></Card></>;
  return (
    <>
      <PageHead title="School Transport" subtitle={r.name} />
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Bus Number" value={r.bus} red />
        <Stat label="Pickup Time" value={r.pickup} />
        <Stat label="Drop Time" value={r.drop} />
        <Stat label="Driver" value={r.driver} hint={r.phone} />
      </div>
      <Card>
        <h3 style={{ marginBottom: 8 }}>Route Stops</h3>
        {r.stops.map((s, i) => <div className="list-item" key={s}><small>{i + 1}</small><b>{s}</b></div>)}
      </Card>
    </>
  );
}

function Library() {
  const { libraryIssues } = useErp();
  const { child } = useChild();
  const list = libraryIssues.filter((l) => l.student === child.name);
  return (
    <>
      <PageHead title="Library" subtitle="Books issued to your account" />
      <Card>
        <Table
          cols={[
            { label: 'Book Title', render: (r) => <b>{r.book}</b> },
            { label: 'Issued On', key: 'issued' },
            { label: 'Due Date', key: 'due' },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
          ]}
          rows={list}
          emptyMessage="No library books issued."
        />
      </Card>
    </>
  );
}

function Events() {
  const { events } = useErp();
  return (
    <>
      <PageHead title="Events & Holidays" />
      <Card>
        {events.map((e) => <div className="list-item" key={e.id}><div className="grow"><b>{e.title}</b><small>{e.date}</small></div><span className="badge">{e.type}</span></div>)}
      </Card>
    </>
  );
}

function Messages() {
  const { helpdesk, actions } = useErp();
  const { child } = useChild();
  const [text, setText] = useState('');
  const [toast, setToast] = useToast();
  const mine = helpdesk.filter((h) => h.studentId === child.id || h.from.includes(child.guardian));

  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return setToast('Please enter your question or concern');
    actions.addHelpdeskTicket({
      from: `${child.guardian} (Parent)`,
      studentId: child.id,
      subject: text.slice(0, 42),
      text,
    });
    setText('');
    setToast('Ticket submitted to School Office');
  };

  return (
    <>
      <PageHead title="Help Desk" />
      <div className="grid g2">
        <Card>
          <h3 style={{ marginBottom: 12 }}>Raise a Support Ticket</h3>
          <form onSubmit={send}>
            <Field label="Question or Complaint"><textarea required rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Describe your query..." /></Field>
            <button type="submit" className="btn">Submit Ticket</button>
          </form>
        </Card>
        <Card>
          <h3>Your Tickets</h3>
          {mine.length === 0 && <small className="muted">No support tickets yet.</small>}
          {mine.map((m) => (
            <div className="list-item" key={m.id}>
              <div className="grow">
                <b>{m.subject}</b>
                {m.reply && <small>Reply: {m.reply}</small>}
              </div>
              <Badge>{m.status}</Badge>
            </div>
          ))}
        </Card>
      </div>
      {toast}
    </>
  );
}

function Notices() {
  const { notices } = useErp();
  return (
    <>
      <PageHead title="School Notices" />
      <div className="grid g2">
        {notices.filter((n) => n.audience !== 'Staff').map((n) => (
          <Card key={n.id}>
            <b>{n.title}</b>
            <p style={{ margin: '8px 0' }}>{n.body}</p>
            <small>{n.date}</small>
          </Card>
        ))}
      </div>
    </>
  );
}

function Profile({ onLogout }) {
  const { teacherName } = useErp();
  const { child, myClass } = useChild();
  const rows = [
    ['Student Name', child.name],
    ['Class', child.cls],
    ['Roll Number', child.roll],
    ['Admission No.', child.admNo],
    ['Parent / Guardian', child.guardian],
    ['Phone', child.phone],
    ['Class Teacher', teacherName(myClass.classTeacherId)],
  ];
  return (
    <>
      <PageHead title="Student Profile">
        <button type="button" className="btn ghost sm" onClick={onLogout}>Sign Out</button>
      </PageHead>
      <Card style={{ maxWidth: 520 }}>
        {rows.map(([k, v]) => <div className="list-item" key={k}><small className="grow">{k}</small><b>{v}</b></div>)}
      </Card>
    </>
  );
}

export default function MobileApp() {
  const { students } = useErp();
  const nav = useNavigate();
  const [studentId, setStudentId] = useState(() => {
    const sso = consumeSsoLaunchHash('school_erp_token');
    if (sso?.student) {
      const matched =
        students.find((s) => s.admNo === sso.student.admNo || s.phone === sso.student.phone || s.name === sso.student.name) ||
        students[5] ||
        students[0];
      if (matched) {
        try { localStorage.setItem('studentId', String(matched.id)); } catch {}
        return matched.id;
      }
    }
    return getSavedStudentId();
  });

  const login = (id) => {
    try { localStorage.setItem('studentId', String(id)); } catch {}
    setStudentId(Number(id));
    nav('/');
  };

  const logout = () => {
    try { localStorage.removeItem('studentId'); } catch {}
    setStudentId(0);
    nav('/');
  };

  const matched = students.find((s) => s.id === studentId);
  if (!studentId || !matched) return <StudentLogin onLogin={login} />;

  return (
    <Routes>
      <Route path="/" element={<StudentShell onLogout={logout} />}>
        <Route index element={<Home />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="fees" element={<Fees />} />
        <Route path="homework" element={<Homework />} />
        <Route path="results" element={<Results />} />
        <Route path="timetable" element={<Timetable />} />
        <Route path="diary" element={<Diary />} />
        <Route path="leave" element={<Leave />} />
        <Route path="transport" element={<Transport />} />
        <Route path="library" element={<Library />} />
        <Route path="events" element={<Events />} />
        <Route path="messages" element={<Messages />} />
        <Route path="notices" element={<Notices />} />
        <Route path="profile" element={<Profile onLogout={logout} />} />
      </Route>
    </Routes>
  );
}
