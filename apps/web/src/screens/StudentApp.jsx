import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { launchFeeCheckout } from '@school/ui';
import { AppCard, HeroBanner, Icon, KeyValueRow, NavHeader, StatusBadge, formatRupee } from '../components/MobileUi.jsx';
import { TODAY, useMobileStore } from '../state/mobileStore.jsx';

const SERVICES = (switchTab, pushScreen) => [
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

export function StudentApp() {
  const store = useMobileStore();
  const qc = useQueryClient();
  const [tab, setTab] = useState(0);
  const [screen, setScreen] = useState('');
  const [payingId, setPayingId] = useState('');
  const [leaveForm, setLeaveForm] = useState({ fromDate: TODAY, toDate: TODAY, reason: '' });
  const [ticketMsg, setTicketMsg] = useState('');

  const { data: childrenData } = useQuery({ queryKey: ['web-stu', 'children'], queryFn: () => store.client.get('/api/v1/student/children') });
  const { data: ovData, isLoading: ovLoad } = useQuery({ queryKey: ['web-stu', 'overview'], queryFn: () => store.client.get('/api/v1/student/overview') });
  const { data: attData } = useQuery({ queryKey: ['web-stu', 'attendance'], queryFn: () => store.client.get('/api/v1/student/attendance', { query: { limit: 60 } }), enabled: tab === 1 });
  const { data: feeData } = useQuery({ queryKey: ['web-stu', 'fees'], queryFn: () => store.client.get('/api/v1/student/fees'), enabled: tab === 2 });
  const { data: hwData } = useQuery({ queryKey: ['web-stu', 'homework'], queryFn: () => store.client.get('/api/v1/student/homework'), enabled: tab === 3 });
  const { data: resData } = useQuery({ queryKey: ['web-stu', 'results'], queryFn: () => store.client.get('/api/v1/student/results'), enabled: screen === 'results' });
  const { data: diaryData } = useQuery({ queryKey: ['web-stu', 'diary'], queryFn: () => store.client.get('/api/v1/student/diary'), enabled: screen === 'diary' });
  const { data: leaveData } = useQuery({ queryKey: ['web-stu', 'leaves'], queryFn: () => store.client.get('/api/v1/student/leaves'), enabled: screen === 'leave' });
  const { data: libData } = useQuery({ queryKey: ['web-stu', 'library'], queryFn: () => store.client.get('/api/v1/student/library'), enabled: screen === 'library' });
  const { data: evData } = useQuery({ queryKey: ['web-stu', 'events'], queryFn: () => store.client.get('/api/v1/student/events'), enabled: screen === 'events' });
  const { data: hdData } = useQuery({ queryKey: ['web-stu', 'helpdesk'], queryFn: () => store.client.get('/api/v1/student/helpdesk'), enabled: screen === 'helpdesk' });

  const submitHw = useMutation({
    mutationFn: (id) => store.client.post(`/api/v1/student/homework/${id}/submit`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['web-stu', 'homework'] }); qc.invalidateQueries({ queryKey: ['web-stu', 'overview'] }); store.showToast('Homework marked done'); },
    onError: (e) => store.showToast(e.message),
  });
  const applyLeave = useMutation({
    mutationFn: (b) => store.client.post('/api/v1/student/leaves', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['web-stu', 'leaves'] }); setLeaveForm({ fromDate: TODAY, toDate: TODAY, reason: '' }); store.showToast('Leave submitted'); },
    onError: (e) => store.showToast(e.message),
  });
  const sendTicket = useMutation({
    mutationFn: (b) => store.client.post('/api/v1/student/helpdesk', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['web-stu', 'helpdesk'] }); setTicketMsg(''); store.showToast('Inquiry sent'); },
    onError: (e) => store.showToast(e.message),
  });

  const switchChild = async (studentId) => {
    try {
      const res = await store.client.post('/api/v1/student/children/switch', { studentId });
      store.setAuthenticatedSession({ token: res.token, user: { ...store.user, student: res.student }, school: store.school }, false);
      store.clearQueryCache();
      store.showToast(`Switched to ${res.student.name}`);
    } catch (e) {
      store.showToast(e.message);
    }
  };

  const payFee = async (fee) => {
    setPayingId(fee.id);
    try {
      const out = await launchFeeCheckout({
        client: store.client,
        feeId: fee.id,
        studentName: ovData?.student?.name,
        schoolName: store.school?.name,
        description: `${fee.month} Fee`,
      });
      if (out.cancelled) store.showToast('Payment cancelled');
      else {
        qc.invalidateQueries({ queryKey: ['web-stu', 'fees'] });
        store.showToast(`Paid! Receipt ${out.verified?.receiptNo || ''}`);
      }
    } catch (e) {
      store.showToast(e.message || 'Payment failed');
    } finally {
      setPayingId('');
    }
  };

  const st = ovData?.student || store.user?.student || {};
  const children = childrenData?.children || [];

  if (screen) {
    return (
      <>
        <NavHeader title={screen[0].toUpperCase() + screen.slice(1)} onBack={() => setScreen('')} />
        <div className="mob-scroll">
          {screen === 'results' && (resData?.results || []).map((ex) => (
            <AppCard key={ex.examName}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>{ex.examName} ({ex.academicYear})</strong>
                <StatusBadge status={`${ex.pct}%`} />
              </div>
              {(ex.subjects || []).map((sb) => <KeyValueRow key={sb.subject} label={sb.subject} value={`${sb.score}/${sb.maxScore}`} />)}
            </AppCard>
          ))}
          {screen === 'timetable' && (ovData?.timetable || []).map((sl) => (
            <AppCard key={sl.id}><KeyValueRow label={`${sl.day} · ${sl.time}`} value={`${sl.subject} (${sl.teacher?.name || '—'})`} /></AppCard>
          ))}
          {screen === 'diary' && (diaryData?.diary || []).map((d) => (
            <AppCard key={d.id}><strong>{d.subject} · {d.toLabel}</strong><div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>{d.text}</div></AppCard>
          ))}
          {screen === 'leave' && (
            <>
              <form className="mob-card" onSubmit={(e) => { e.preventDefault(); applyLeave.mutate(leaveForm); }} style={{ display: 'grid', gap: 8 }}>
                <label className="mob-label">From</label><input type="date" className="mob-input" value={leaveForm.fromDate} onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })} required />
                <label className="mob-label">To</label><input type="date" className="mob-input" value={leaveForm.toDate} onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })} required />
                <label className="mob-label">Reason</label><textarea className="mob-input" rows={2} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} required />
                <button type="submit" className="mob-btn">Apply Leave</button>
              </form>
              {(leaveData?.leaves || []).map((l) => (
                <AppCard key={l.id}><KeyValueRow label={`${l.fromDate} → ${l.toDate}`} value={<StatusBadge status={l.status} />} /><div className="mob-muted" style={{ fontSize: 12 }}>{l.reason}</div></AppCard>
              ))}
            </>
          )}
          {screen === 'transport' && (
            <AppCard>
              {st.route ? (
                <>
                  <strong>{st.route.name} ({st.route.busNumber})</strong>
                  <KeyValueRow label="Driver" value={`${st.route.driverName || '—'} · ${st.route.driverPhone || '—'}`} />
                  <KeyValueRow label="Pickup / Drop" value={`${st.route.pickupTime || '—'} / ${st.route.dropTime || '—'}`} />
                  <KeyValueRow label="Stops" value={(st.route.stops || []).join(' → ') || '—'} />
                </>
              ) : <div className="mob-muted">No bus route assigned</div>}
            </AppCard>
          )}
          {screen === 'library' && (libData?.issues || []).map((is) => (
            <AppCard key={is.id}><KeyValueRow label={is.book?.title || 'Book'} value={<StatusBadge status={is.status} />} /><div className="mob-muted" style={{ fontSize: 12 }}>Due: {is.dueDate}</div></AppCard>
          ))}
          {screen === 'events' && (evData?.events || []).map((ev) => (
            <AppCard key={ev.id}><KeyValueRow label={`${ev.title} (${ev.date})`} value={<StatusBadge status={ev.type} />} /></AppCard>
          ))}
          {screen === 'helpdesk' && (
            <>
              <form className="mob-card" onSubmit={(e) => { e.preventDefault(); sendTicket.mutate({ message: ticketMsg.trim() }); }} style={{ display: 'grid', gap: 8 }}>
                <textarea className="mob-input" rows={3} placeholder="Ask the school office…" value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} required />
                <button type="submit" className="mob-btn">Send Inquiry</button>
              </form>
              {(hdData?.tickets || []).map((t) => (
                <AppCard key={t.id}><strong>{t.message}</strong>{t.reply && <div className="mob-muted" style={{ fontSize: 12 }}>Reply: {t.reply}</div>}<StatusBadge status={t.status} /></AppCard>
              ))}
            </>
          )}
          {screen === 'notices' && (ovData?.notices || []).map((n) => (
            <AppCard key={n.id}><strong>{n.title}</strong><div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>{n.body}</div></AppCard>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <NavHeader
        title={st.name || 'Student'}
        right={<button type="button" className="mob-icon-btn" onClick={store.logout} title="Sign Out"><Icon name="logout" size={18} /></button>}
      />
      <div className="mob-scroll">
        {children.length > 1 && (
          <select className="mob-input" value={st.id || ''} onChange={(e) => switchChild(e.target.value)}>
            {children.map((ch) => <option key={ch.id} value={ch.id}>{ch.name} ({ch.cls?.name || ''})</option>)}
          </select>
        )}

        {tab === 0 && (
          <>
            <HeroBanner>
              <div style={{ fontSize: 12, opacity: 0.78 }}>{store.school?.name || 'School'}</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{st.guardianName || store.user?.name}</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{st.name} · Class {st.cls?.name || '—'} · Roll #{st.roll ?? '—'}</div>
            </HeroBanner>
            {/* Explicitly no fee figures on Home overview */}
            <div className="mob-row2">
              <AppCard onClick={() => setTab(1)}><div className="mob-muted" style={{ fontSize: 12 }}>Attendance</div><div style={{ fontSize: 22, fontWeight: 700 }}>{ovLoad ? '…' : `${st.attendancePct ?? 0}%`}</div></AppCard>
              <AppCard onClick={() => setTab(3)}><div className="mob-muted" style={{ fontSize: 12 }}>Pending Homework</div><div style={{ fontSize: 22, fontWeight: 700 }}>{ovLoad ? '…' : (ovData?.pendingHomeworkCount ?? 0)}</div></AppCard>
            </div>
            <div className="mob-service-grid">
              {SERVICES(setTab, setScreen).map((svc) => (
                <button key={svc.label} type="button" className="mob-service-tile" onClick={svc.onTap}>
                  <Icon name={svc.icon} size={20} color="var(--m-red)" />
                  <span>{svc.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 1 && (attData?.records || []).map((r) => (
          <AppCard key={r.date}><KeyValueRow label={r.date} value={<StatusBadge status={r.status} />} /></AppCard>
        ))}

        {tab === 2 && (feeData?.fees || []).map((f) => {
          const due = Math.max(0, f.total - f.paid);
          return (
            <AppCard key={f.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{f.month}</strong>
                <StatusBadge status={f.status} />
              </div>
              <KeyValueRow label="Total / Paid" value={`${formatRupee(f.total)} / ${formatRupee(f.paid)}`} />
              <KeyValueRow label="Balance Due" value={formatRupee(due)} />
              {due > 0 && feeData?.onlinePaymentsEnabled && (
                <button type="button" className="mob-btn" style={{ width: '100%', marginTop: 8 }} disabled={payingId === f.id} onClick={() => payFee(f)}>
                  {payingId === f.id ? 'Opening Checkout…' : `Pay ${formatRupee(due)} Online`}
                </button>
              )}
            </AppCard>
          );
        })}

        {tab === 3 && (hwData?.homework || []).map((hw) => (
          <AppCard key={hw.id}>
            <strong>{hw.title}</strong>
            <div className="mob-muted" style={{ fontSize: 12 }}>{hw.subject} · Due {hw.dueDate}</div>
            <div style={{ marginTop: 8 }}>
              {hw.submittedByMe ? <StatusBadge status="SUBMITTED" /> : <button type="button" className="mob-btn" onClick={() => submitHw.mutate(hw.id)}>Mark Completed</button>}
            </div>
          </AppCard>
        ))}
      </div>

      <div className="mob-tabbar">
        {[['Home', 'home'], ['Attend', 'calendar'], ['Fees', 'rupee'], ['Work', 'homework']].map(([lbl, ic], idx) => (
          <button key={lbl} type="button" className={tab === idx ? 'active' : ''} onClick={() => setTab(idx)}>
            <Icon name={ic} size={18} />
            <span>{lbl}</span>
          </button>
        ))}
      </div>
    </>
  );
}
