import React, { useState } from 'react';
import {
  AppCard,
  HeroBanner,
  Icon,
  KeyValueRow,
  NavHeader,
  StatusBadge,
  formatRupee,
} from '../components/MobileUi.jsx';
import {
  DAYS,
  EXAM_LIST,
  SEED_EVENTS,
  SUBJECTS,
  TODAY_LABEL,
  timetableForDay,
  useMobileStore,
} from '../state/mobileStore.jsx';

function buildServices(switchTab, pushScreen) {
  return [
    { label: 'Attendance', icon: 'calendar', onTap: () => switchTab(1) },
    { label: 'Fees', icon: 'rupee', onTap: () => switchTab(2) },
    { label: 'Homework', icon: 'homework', onTap: () => switchTab(3) },
    { label: 'Results', icon: 'star', onTap: () => pushScreen('results') },
    { label: 'Timetable', icon: 'clock', onTap: () => pushScreen('timetable') },
    { label: 'Diary', icon: 'book', onTap: () => pushScreen('diary') },
    { label: 'Leave', icon: 'leave', onTap: () => pushScreen('leave') },
    { label: 'Transport', icon: 'bus', onTap: () => pushScreen('transport') },
    { label: 'Library', icon: 'library', onTap: () => pushScreen('library') },
    { label: 'Events', icon: 'events', onTap: () => pushScreen('events') },
    { label: 'Help Desk', icon: 'help', onTap: () => pushScreen('helpdesk') },
    { label: 'Notices', icon: 'notice', onTap: () => pushScreen('notices') },
  ];
}

function HomeTab({ switchTab, pushScreen }) {
  const store = useMobileStore();
  const s = store.currentStudent;
  const pendingHw = store.myHomework.filter((h) => h.status !== 'Submitted').length;
  const todayPeriods = timetableForDay(2).slice(0, 3);
  const services = buildServices(switchTab, pushScreen);
  const notices = store.visibleNotices;

  return (
    <div className="mob-scroll">
      <HeroBanner>
        <div style={{ fontSize: 12, opacity: 0.78 }}>Welcome back,</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{s.guardian}</div>
        <div style={{ fontSize: 12, opacity: 0.82, marginTop: 2 }}>Daily summary for {s.name}</div>
      </HeroBanner>

      <div className="mob-row2">
        <AppCard onClick={() => switchTab(1)}>
          <div className="mob-muted" style={{ fontSize: 12 }}>Attendance</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{s.attendance}%</div>
        </AppCard>
        <AppCard onClick={() => switchTab(3)}>
          <div className="mob-muted" style={{ fontSize: 12 }}>Pending Homework</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{pendingHw}</div>
        </AppCard>
      </div>

      <div className="mob-service-grid">
        {services.map((svc) => (
          <button key={svc.label} type="button" className="mob-service-tile" onClick={svc.onTap}>
            <Icon name={svc.icon} size={20} color="var(--m-red)" />
            <span>{svc.label}</span>
          </button>
        ))}
      </div>

      <AppCard>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>Today's Classes</div>
          <button
            type="button"
            onClick={() => pushScreen('timetable')}
            style={{ background: 'none', border: 'none', color: 'var(--m-muted)', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Full schedule →
          </button>
        </div>
        {todayPeriods.map((p, idx) => (
          <div key={p.time} style={{ padding: '8px 0', borderBottom: idx < todayPeriods.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="mob-muted" style={{ width: 46, fontSize: 12 }}>{p.time}</div>
            <div>
              <div style={{ fontWeight: 600 }}>{p.subject}</div>
              <div className="mob-muted" style={{ fontSize: 12 }}>{p.teacher}</div>
            </div>
          </div>
        ))}
      </AppCard>

      {notices.length > 0 && (
        <AppCard onClick={() => pushScreen('notices')}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>Latest Notice</div>
          <div style={{ fontWeight: 600 }}>{notices[0].title}</div>
          <div className="mob-muted" style={{ fontSize: 12, marginTop: 2 }}>{notices[0].date}</div>
        </AppCard>
      )}
    </div>
  );
}

function AttendanceTab({ pushScreen }) {
  const absentDays = new Set([5, 12, 19]);
  const headers = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">Attendance · November 2026</h2>
      <div className="mob-row2">
        <AppCard>
          <div className="mob-muted" style={{ fontSize: 12 }}>Present</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>18 days</div>
        </AppCard>
        <AppCard>
          <div className="mob-muted" style={{ fontSize: 12 }}>Absent</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--m-red)', marginTop: 4 }}>3 days</div>
        </AppCard>
      </div>

      <AppCard>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <span style={{ fontSize: 12 }}>Today ({TODAY_LABEL})</span>
          <StatusBadge status="Present" />
        </div>
        <div className="mob-cal-grid">
          {headers.map((h, i) => (
            <div key={i} className="mob-cal-cell mob-muted" style={{ fontWeight: 700, fontSize: 11 }}>{h}</div>
          ))}
          {Array.from({ length: 30 }, (_, i) => {
            const day = i + 1;
            const sunday = (day - 1) % 7 === 0;
            const isAbsent = absentDays.has(day);
            const isFuture = day > 25;
            const style = {};
            if (sunday) {
              style.color = 'var(--m-muted)';
            } else if (!isFuture && isAbsent) {
              style.background = 'var(--m-red)';
              style.color = 'var(--m-on-red)';
              style.fontWeight = 700;
            } else if (!isFuture) {
              style.background = 'var(--m-panel2)';
              style.border = '1px solid var(--m-border)';
            } else {
              style.background = 'var(--m-panel2)';
            }
            return <div key={day} className="mob-cal-cell" style={style}>{day}</div>;
          })}
        </div>
        <div className="mob-muted" style={{ fontSize: 11, marginTop: 10 }}>
          Red = Absent · Outlined = Present · Dimmed = Holiday
        </div>
      </AppCard>

      <button type="button" className="mob-btn outline" onClick={() => pushScreen('leave')}>
        Apply for Leave
      </button>
    </div>
  );
}

function FeesTab() {
  const store = useMobileStore();
  const s = store.currentStudent;
  const fee = store.myFee;
  const due = fee.total - fee.paid;
  const isPaid = fee.status === 'Paid' || due <= 0;

  const [payOpen, setPayOpen] = useState(false);
  const [payMode, setPayMode] = useState('UPI');
  const [receipt, setReceipt] = useState(null);

  const history = [
    { month: 'October 2026', amount: 4500, mode: 'UPI', receiptNo: 'RCP-2491' },
    { month: 'September 2026', amount: 4500, mode: 'Card', receiptNo: 'RCP-2380' },
    { month: 'August 2026', amount: 4500, mode: 'UPI', receiptNo: 'RCP-2214' },
  ];

  const handlePay = () => {
    const rcp = store.payCurrentFee(payMode);
    setPayOpen(false);
    store.showToast('Fee payment successful');
    setReceipt({ month: rcp.month, amount: rcp.paid, mode: rcp.mode, receiptNo: rcp.receiptNo });
  };

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">Fees &amp; Receipts</h2>
      <HeroBanner>
        <div style={{ fontSize: 12, opacity: 0.78 }}>{fee.month}</div>
        <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
          {isPaid ? 'All Dues Cleared' : `${formatRupee(due)} Due`}
        </div>
        <div style={{ fontSize: 12, opacity: 0.82, marginTop: 4 }}>
          {isPaid ? `Paid via ${fee.mode}` : `Due Date: ${fee.due}`}
        </div>
      </HeroBanner>

      {!isPaid && (
        <button type="button" className="mob-btn" onClick={() => setPayOpen(true)}>
          Pay Now (UPI / Card)
        </button>
      )}

      <AppCard>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Payment History</div>
        {fee.paid > 0 && (
          <div
            onClick={() => setReceipt({ month: fee.month, amount: fee.paid, mode: fee.mode, receiptNo: fee.receiptNo })}
            style={{ padding: '10px 0', borderBottom: '1px solid var(--m-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>{fee.month}</div>
              <div className="mob-muted" style={{ fontSize: 12 }}>{formatRupee(fee.paid)} · View Receipt</div>
            </div>
            <StatusBadge status={fee.status} />
          </div>
        )}
        {history.map((h, i) => (
          <div
            key={h.receiptNo}
            onClick={() => setReceipt(h)}
            style={{
              padding: '10px 0',
              borderBottom: i < history.length - 1 ? '1px solid var(--m-border)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>{h.month}</div>
              <div className="mob-muted" style={{ fontSize: 12 }}>{formatRupee(h.amount)} · Receipt PDF</div>
            </div>
            <StatusBadge status="Paid" />
          </div>
        ))}
      </AppCard>

      {payOpen && (
        <div className="mob-overlay" onClick={() => setPayOpen(false)}>
          <div className="mob-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Online Fee Payment</h3>
            <div style={{ fontWeight: 600, marginBottom: 12 }}>Payable Amount: {formatRupee(due)}</div>
            <div className="mob-field">
              <label>Payment Method</label>
              <select className="mob-select" value={payMode} onChange={(e) => setPayMode(e.target.value)}>
                <option>UPI</option>
                <option>Debit / Credit Card</option>
                <option>NetBanking</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="mob-btn outline sm" onClick={() => setPayOpen(false)}>Cancel</button>
              <button type="button" className="mob-btn sm" onClick={handlePay}>Pay {formatRupee(due)}</button>
            </div>
          </div>
        </div>
      )}

      {receipt && (
        <div className="mob-overlay" onClick={() => setReceipt(null)}>
          <div className="mob-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Receipt · {receipt.receiptNo || 'RCP'}</h3>
            <div style={{ fontWeight: 700 }}>{store.activeSchoolName}</div>
            <div className="mob-muted" style={{ fontSize: 12, marginBottom: 10 }}>Powered by Edunoxis</div>
            <KeyValueRow label="Student" value={`${s.name} (${s.cls})`} />
            <KeyValueRow label="Month" value={receipt.month} />
            <KeyValueRow label="Paid Amount" value={formatRupee(receipt.amount)} />
            <KeyValueRow label="Payment Mode" value={receipt.mode} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" className="mob-btn sm" onClick={() => setReceipt(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HomeworkTab() {
  const store = useMobileStore();
  const list = store.myHomework;

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">Homework</h2>
      {list.length === 0 && (
        <AppCard><span className="mob-muted">No homework assigned right now.</span></AppCard>
      )}
      {list.map((hw) => (
        <AppCard key={hw.id}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontWeight: 700 }}>{hw.title}</div>
            <StatusBadge status={hw.status} />
          </div>
          <div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>
            {hw.subject} · {hw.teacher} · Due {hw.due}
          </div>
          {hw.status !== 'Submitted' && (
            <button
              type="button"
              className="mob-btn sm"
              style={{ marginTop: 10 }}
              onClick={() => {
                store.submitHomework(hw.id);
                store.showToast('Homework submitted');
              }}
            >
              Upload &amp; Submit
            </button>
          )}
        </AppCard>
      ))}
    </div>
  );
}

function MoreTab({ switchTab, pushScreen }) {
  const services = [
    ...buildServices(switchTab, pushScreen),
    { label: 'Profile', icon: 'user', onTap: () => pushScreen('profile') },
  ];

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">All Services</h2>
      <div className="mob-service-grid">
        {services.map((svc) => (
          <button key={svc.label} type="button" className="mob-service-tile" onClick={svc.onTap}>
            <Icon name={svc.icon} size={20} color="var(--m-red)" />
            <span>{svc.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function StudentDetailView({ screen, onBack }) {
  const store = useMobileStore();
  const s = store.currentStudent;
  const [exam, setExam] = useState(EXAM_LIST[1]);
  const [reportOpen, setReportOpen] = useState(false);
  const [dayIdx, setDayIdx] = useState(2);
  const [leaveForm, setLeaveForm] = useState({ from: '', to: '', reason: '' });
  const [ticketText, setTicketText] = useState('');

  if (screen === 'results') {
    const res = store.resultFor(exam);
    return (
      <>
        <NavHeader title="Exam Results" onBack={onBack} />
        <div className="mob-scroll">
          <div className="mob-chips">
            {EXAM_LIST.map((e) => (
              <button key={e} type="button" className={`mob-chip ${exam === e ? 'active' : ''}`} onClick={() => setExam(e)}>
                {e}
              </button>
            ))}
          </div>
          <HeroBanner>
            <div style={{ fontSize: 12, opacity: 0.78 }}>{exam}</div>
            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{res.pct}% · Grade {res.grade}</div>
            <div style={{ fontSize: 12, opacity: 0.82, marginTop: 2 }}>Total {res.total} / {SUBJECTS.length * 100}</div>
          </HeroBanner>
          <AppCard>
            {SUBJECTS.map((subj, i) => (
              <div key={subj} style={{ marginBottom: i < SUBJECTS.length - 1 ? 12 : 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span>{subj}</span>
                  <b>{res.marks[i]}/100</b>
                </div>
                <div className="mob-progress"><div style={{ width: `${res.marks[i]}%` }} /></div>
              </div>
            ))}
          </AppCard>
          <button type="button" className="mob-btn outline" onClick={() => setReportOpen(true)}>View Report Card</button>
        </div>

        {reportOpen && (
          <div className="mob-overlay" onClick={() => setReportOpen(false)}>
            <div className="mob-dialog" onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 6px' }}>Report Card · {exam}</h3>
              <div style={{ fontWeight: 700 }}>{store.activeSchoolName}</div>
              <div className="mob-muted" style={{ fontSize: 12, marginBottom: 10 }}>
                {s.name} · {s.cls} · Roll {s.roll}
              </div>
              {SUBJECTS.map((subj, i) => (
                <KeyValueRow key={subj} label={subj} value={`${res.marks[i]}/100`} />
              ))}
              <KeyValueRow label={`Total (${res.pct}%)`} value={`Grade ${res.grade}`} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                <button type="button" className="mob-btn sm" onClick={() => setReportOpen(false)}>Close</button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (screen === 'timetable') {
    const periods = timetableForDay(dayIdx);
    return (
      <>
        <NavHeader title="Timetable" onBack={onBack} />
        <div className="mob-scroll">
          <div className="mob-chips">
            {DAYS.map((d, i) => (
              <button key={d} type="button" className={`mob-chip ${dayIdx === i ? 'active' : ''}`} onClick={() => setDayIdx(i)}>
                {d}
              </button>
            ))}
          </div>
          <AppCard>
            {periods.map((p, i) => (
              <div key={p.time} style={{ padding: '10px 0', borderBottom: i < periods.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', gap: 12 }}>
                <div className="mob-muted" style={{ width: 52, fontSize: 12 }}>
                  P{i + 1}<br />{p.time}
                </div>
                <div>
                  <div style={{ fontWeight: 700 }}>{p.subject}</div>
                  <div className="mob-muted" style={{ fontSize: 12 }}>{p.teacher}</div>
                </div>
              </div>
            ))}
          </AppCard>
        </div>
      </>
    );
  }

  if (screen === 'diary') {
    return (
      <>
        <NavHeader title="Teacher Diary" onBack={onBack} />
        <div className="mob-scroll">
          {store.myDiary.map((d) => (
            <AppCard key={d.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <b>{d.teacher}</b>
                <StatusBadge status={d.subject} />
              </div>
              <div>{d.text}</div>
              <div className="mob-muted" style={{ fontSize: 12, marginTop: 6 }}>{d.date}</div>
            </AppCard>
          ))}
        </div>
      </>
    );
  }

  if (screen === 'leave') {
    const submitLeave = (e) => {
      e.preventDefault();
      if (!leaveForm.from.trim() || !leaveForm.reason.trim()) {
        store.showToast('Start date and reason are required');
        return;
      }
      store.applyLeave(leaveForm);
      setLeaveForm({ from: '', to: '', reason: '' });
      store.showToast('Leave application sent to Class Teacher');
    };
    return (
      <>
        <NavHeader title="Apply for Leave" onBack={onBack} />
        <div className="mob-scroll">
          <AppCard>
            <form onSubmit={submitLeave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="mob-field">
                <label>From Date</label>
                <input type="date" className="mob-input" value={leaveForm.from} onChange={(e) => setLeaveForm({ ...leaveForm, from: e.target.value })} />
              </div>
              <div className="mob-field">
                <label>To Date</label>
                <input type="date" className="mob-input" value={leaveForm.to} onChange={(e) => setLeaveForm({ ...leaveForm, to: e.target.value })} />
              </div>
              <div className="mob-field">
                <label>Reason</label>
                <textarea rows={3} className="mob-textarea" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason for leave" />
              </div>
              <button type="submit" className="mob-btn">Submit Leave Request</button>
            </form>
          </AppCard>
          <AppCard>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Leave History</div>
            {store.myLeaves.length === 0 && <span className="mob-muted">No leave requests yet.</span>}
            {store.myLeaves.map((l, i) => (
              <div key={l.id} style={{ padding: '8px 0', borderBottom: i < store.myLeaves.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{l.from} to {l.to}</div>
                  <div className="mob-muted" style={{ fontSize: 12 }}>{l.reason}</div>
                </div>
                <StatusBadge status={l.status} />
              </div>
            ))}
          </AppCard>
        </div>
      </>
    );
  }

  if (screen === 'transport') {
    const r = store.myRoute;
    return (
      <>
        <NavHeader title="School Transport" onBack={onBack} />
        <div className="mob-scroll">
          <HeroBanner>
            <div style={{ fontSize: 12, opacity: 0.78 }}>{r.name}</div>
            <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{r.bus}</div>
            <div style={{ fontSize: 12, opacity: 0.82, marginTop: 4 }}>Pickup {r.pickup} · Drop {r.drop}</div>
          </HeroBanner>
          <AppCard>
            <KeyValueRow label="Driver" value={r.driver} />
            <KeyValueRow label="Contact" value={r.phone} />
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 12, marginBottom: 6 }}>Route Stops</div>
            {r.stops.map((st, idx) => (
              <div key={st} style={{ padding: '8px 0', borderBottom: idx < r.stops.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', gap: 12 }}>
                <span className="mob-muted" style={{ width: 20 }}>{idx + 1}</span>
                <b>{st}</b>
              </div>
            ))}
          </AppCard>
        </div>
      </>
    );
  }

  if (screen === 'library') {
    return (
      <>
        <NavHeader title="Library" onBack={onBack} />
        <div className="mob-scroll">
          {store.myLibraryBooks.length === 0 && <AppCard><span className="mob-muted">No library books issued.</span></AppCard>}
          {store.myLibraryBooks.map((b) => (
            <AppCard key={b.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>{b.book}</b>
                <StatusBadge status={b.status} />
              </div>
              <div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>Issued {b.issued} · Due {b.due}</div>
            </AppCard>
          ))}
        </div>
      </>
    );
  }

  if (screen === 'events') {
    return (
      <>
        <NavHeader title="Events & Holidays" onBack={onBack} />
        <div className="mob-scroll">
          <AppCard>
            {SEED_EVENTS.map((ev, i) => (
              <div key={ev.id} style={{ padding: '10px 0', borderBottom: i < SEED_EVENTS.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{ev.title}</div>
                  <div className="mob-muted" style={{ fontSize: 12 }}>{ev.date}</div>
                </div>
                <StatusBadge status={ev.type} />
              </div>
            ))}
          </AppCard>
        </div>
      </>
    );
  }

  if (screen === 'helpdesk') {
    const sendTicket = (e) => {
      e.preventDefault();
      if (!ticketText.trim()) {
        store.showToast('Please enter your question or concern');
        return;
      }
      store.submitTicket(ticketText);
      setTicketText('');
      store.showToast('Ticket submitted to School Office');
    };
    return (
      <>
        <NavHeader title="Help Desk" onBack={onBack} />
        <div className="mob-scroll">
          <AppCard>
            <form onSubmit={sendTicket} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="mob-field">
                <label>Submit a question or complaint</label>
                <textarea rows={3} className="mob-textarea" value={ticketText} onChange={(e) => setTicketText(e.target.value)} />
              </div>
              <button type="submit" className="mob-btn">Submit Ticket</button>
            </form>
          </AppCard>
          <AppCard>
            {store.myTickets.length === 0 && <span className="mob-muted">No support tickets yet.</span>}
            {store.myTickets.map((t, i) => (
              <div key={t.id} style={{ padding: '8px 0', borderBottom: i < store.myTickets.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{t.subject}</div>
                  {t.reply && <div className="mob-muted" style={{ fontSize: 12 }}>Reply: {t.reply}</div>}
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </AppCard>
        </div>
      </>
    );
  }

  if (screen === 'notices') {
    return (
      <>
        <NavHeader title="Notices" onBack={onBack} />
        <div className="mob-scroll">
          {store.visibleNotices.map((n) => (
            <AppCard key={n.id}>
              <div style={{ fontWeight: 700 }}>{n.title}</div>
              <div style={{ marginTop: 6 }}>{n.body}</div>
              <div className="mob-muted" style={{ fontSize: 12, marginTop: 6 }}>{n.date}</div>
            </AppCard>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <NavHeader title="Student Profile" onBack={onBack} />
      <div className="mob-scroll">
        <AppCard>
          <KeyValueRow label="Student Name" value={s.name} />
          <KeyValueRow label="Class" value={s.cls} />
          <KeyValueRow label="Roll Number" value={String(s.roll)} />
          <KeyValueRow label="Admission No." value={s.admNo} />
          <KeyValueRow label="Parent / Guardian" value={s.guardian} />
          <KeyValueRow label="Phone" value={s.phone} />
          <KeyValueRow label="Class Teacher" value={s.classTeacher} />
        </AppCard>
        <button type="button" className="mob-btn" onClick={() => { onBack(); store.signOut(); }}>
          Sign Out
        </button>
      </div>
    </>
  );
}

export function StudentApp() {
  const store = useMobileStore();
  const s = store.currentStudent;
  const [tab, setTab] = useState(0);
  const [detail, setDetail] = useState(null);

  if (detail) {
    return <StudentDetailView screen={detail} onBack={() => setDetail(null)} />;
  }

  const navItems = [
    { label: 'Home', icon: 'home' },
    { label: 'Attendance', icon: 'calendar' },
    { label: 'Fees', icon: 'rupee' },
    { label: 'Homework', icon: 'homework' },
    { label: 'More', icon: 'more' },
  ];

  return (
    <>
      <div className="mob-appbar">
        <div className="mob-avatar">{s.name[0]}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{s.name}</div>
          <div className="mob-muted" style={{ fontSize: 11 }}>{s.cls} · Roll {s.roll} · Edunoxis</div>
        </div>
        <button type="button" className="mob-icon-btn" title="Toggle Theme" onClick={store.toggleTheme}>
          <Icon name={store.theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
      </div>

      {tab === 0 && <HomeTab switchTab={setTab} pushScreen={setDetail} />}
      {tab === 1 && <AttendanceTab pushScreen={setDetail} />}
      {tab === 2 && <FeesTab />}
      {tab === 3 && <HomeworkTab />}
      {tab === 4 && <MoreTab switchTab={setTab} pushScreen={setDetail} />}

      <nav className="mob-navbar" aria-label="Student Navigation">
        {navItems.map((item, i) => (
          <button
            key={item.label}
            type="button"
            className={`mob-nav-btn ${tab === i ? 'active' : ''}`}
            onClick={() => setTab(i)}
          >
            <div className="mob-nav-pill">
              <Icon name={item.icon} size={20} color={tab === i ? 'var(--m-red)' : 'var(--m-muted)'} />
            </div>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
