import React, { useState } from 'react';
import {
  AppCard,
  HeroBanner,
  Icon,
  NavHeader,
  StatusBadge,
} from '../components/MobileUi.jsx';
import {
  DAYS,
  EXAM_LIST,
  PERIOD_TIMES,
  SEED_NOTICES,
  formatDateIso,
  formatDateLabel,
  useMobileStore,
} from '../state/mobileStore.jsx';

function TeacherHomeTab({ switchTab, pushDetail }) {
  const store = useMobileStore();
  const t = store.currentTeacher;
  const totalStudents = t.assignedClasses.reduce((sum, cls) => sum + store.rosterFor(cls).length, 0);
  const pendingLeaves = store.classTeacherStudentLeaves.filter((l) => l.status === 'Pending').length;

  return (
    <div className="mob-scroll">
      <HeroBanner>
        <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.78, letterSpacing: '0.8px' }}>EDUNOXIS FACULTY</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>Welcome, {t.name}</div>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
          {t.subject} Faculty{t.classTeacherOf.length ? ` · Class Teacher of ${t.classTeacherOf.join(', ')}` : ''}
        </div>
      </HeroBanner>

      <div className="mob-row2">
        <AppCard onClick={() => switchTab(1)}>
          <div className="mob-muted" style={{ fontSize: 12 }}>Assigned Classes</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{t.assignedClasses.length}</div>
        </AppCard>
        <AppCard onClick={() => switchTab(1)}>
          <div className="mob-muted" style={{ fontSize: 12 }}>Total Students</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{totalStudents}</div>
        </AppCard>
      </div>

      <div className="mob-row2">
        <AppCard onClick={() => switchTab(2)}>
          <div className="mob-muted" style={{ fontSize: 12 }}>Quick Action</div>
          <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>Mark Attendance →</div>
        </AppCard>
        <AppCard onClick={() => pushDetail({ screen: 'leave' })}>
          <div className="mob-muted" style={{ fontSize: 12 }}>Pending Leaves</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--m-red)', marginTop: 4 }}>{pendingLeaves}</div>
        </AppCard>
      </div>

      <AppCard>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>My Assigned Sections</div>
        {t.assignedClasses.map((cls, i) => (
          <div
            key={cls}
            onClick={() => pushDetail({ screen: 'roster', cls })}
            style={{
              padding: '10px 0',
              borderBottom: i < t.assignedClasses.length - 1 ? '1px solid var(--m-border)' : 'none',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontWeight: 700 }}>{cls}</div>
              <div className="mob-muted" style={{ fontSize: 12 }}>{t.subject} · {store.rosterFor(cls).length} students</div>
            </div>
            {t.classTeacherOf.includes(cls) && <StatusBadge status="Approved" />}
          </div>
        ))}
      </AppCard>
    </div>
  );
}

function TeacherClassesTab({ pushDetail }) {
  const store = useMobileStore();
  const t = store.currentTeacher;

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">My Classes</h2>
      {t.assignedClasses.map((cls) => (
        <AppCard key={cls} onClick={() => pushDetail({ screen: 'roster', cls })}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{cls}</div>
              <div className="mob-muted" style={{ fontSize: 12, marginTop: 3 }}>
                {t.subject} · {store.rosterFor(cls).length} students
                {t.classTeacherOf.includes(cls) ? ' · Class Teacher' : ''}
              </div>
            </div>
            <Icon name="chevron" size={18} color="var(--m-muted)" />
          </div>
        </AppCard>
      ))}
    </div>
  );
}

function TeacherAttendanceTab() {
  const store = useMobileStore();
  const t = store.currentTeacher;
  const todayIso = formatDateIso(new Date());
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterdayIso = formatDateIso(yestDate);

  const [cls, setCls] = useState(t.assignedClasses[0]);
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [draft, setDraft] = useState({});
  const [detailDay, setDetailDay] = useState(null);

  const roster = store.rosterFor(cls);
  const saved = store.attendanceFor(cls, selectedDateIso);
  const isMarked = store.hasSavedAttendance(cls, selectedDateIso);
  const dateLabel = formatDateLabel(selectedDateIso);
  const isToday = selectedDateIso === todayIso;

  const statusOf = (id) => draft[id] ?? saved[id] ?? 'Present';
  const presentCount = roster.filter((s) => statusOf(s.id) === 'Present').length;
  const absentCount = roster.length - presentCount;
  const history = store.attendanceHistoryFor(cls);

  const handleSave = () => {
    const full = {};
    roster.forEach((s) => {
      full[s.id] = statusOf(s.id);
    });
    store.saveClassAttendance(cls, full, selectedDateIso);
    store.showToast(`Attendance saved for ${cls} (${dateLabel})`);
  };

  return (
    <div className="mob-scroll">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <h2 className="mob-title">Mark Attendance</h2>
        <select
          className="mob-select"
          style={{ width: 'auto', padding: '7px 10px', fontSize: 13 }}
          value={cls}
          onChange={(e) => { setCls(e.target.value); setDraft({}); }}
        >
          {t.assignedClasses.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>

      <AppCard>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon name="calendar" size={18} color="var(--m-red)" />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
              Taking Attendance For: {dateLabel}{isToday ? ' (Today)' : ''}
            </div>
            <div className="mob-muted" style={{ fontSize: 12, marginTop: 2 }}>
              {cls} · {presentCount} Present · {absentCount} Absent
            </div>
          </div>
          <StatusBadge status={isMarked ? 'Submitted' : 'Pending'} />
        </div>

        <div className="mob-chips" style={{ marginTop: 10, alignItems: 'center' }}>
          <button
            type="button"
            className={`mob-chip ${selectedDateIso === todayIso ? 'active' : ''}`}
            onClick={() => { setSelectedDateIso(todayIso); setDraft({}); }}
          >
            Today ({formatDateLabel(todayIso)})
          </button>
          <button
            type="button"
            className={`mob-chip ${selectedDateIso === yesterdayIso ? 'active' : ''}`}
            onClick={() => { setSelectedDateIso(yesterdayIso); setDraft({}); }}
          >
            Yesterday
          </button>
          <input
            type="date"
            aria-label="Pick attendance date"
            max={todayIso}
            value={selectedDateIso}
            onChange={(e) => {
              if (e.target.value) {
                setSelectedDateIso(e.target.value);
                setDraft({});
              }
            }}
            className="mob-chip"
            style={{ width: 'auto', cursor: 'pointer' }}
          />
        </div>
      </AppCard>

      <AppCard>
        {roster.map((stu, i) => {
          const st = statusOf(stu.id);
          return (
            <div
              key={stu.id}
              style={{
                padding: '8px 0',
                borderBottom: i < roster.length - 1 ? '1px solid var(--m-border)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>Roll {stu.roll} · {stu.name}</div>
                <div style={{ fontSize: 12, color: st === 'Absent' ? 'var(--m-red)' : 'var(--m-muted)' }}>{st}</div>
              </div>
              <button
                type="button"
                className={`mob-chip ${st === 'Present' ? 'active' : ''}`}
                style={st === 'Present' ? { background: 'var(--m-ok-text)', borderColor: 'var(--m-ok-text)' } : undefined}
                onClick={() => setDraft((p) => ({ ...p, [stu.id]: 'Present' }))}
              >
                P
              </button>
              <button
                type="button"
                className={`mob-chip ${st === 'Absent' ? 'active' : ''}`}
                onClick={() => setDraft((p) => ({ ...p, [stu.id]: 'Absent' }))}
              >
                A
              </button>
            </div>
          );
        })}
      </AppCard>

      <button type="button" className="mob-btn" onClick={handleSave}>
        Save Attendance ({dateLabel})
      </button>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Previous Attendance · {cls}</div>
        <span className="mob-muted" style={{ fontSize: 12 }}>{history.length} days</span>
      </div>

      {history.length === 0 ? (
        <AppCard><span className="mob-muted">No previous attendance recorded for {cls} yet.</span></AppCard>
      ) : (
        history.map((day) => {
          const absentNames = roster.filter((s) => day.marks[s.id] === 'Absent').map((s) => s.name);
          return (
            <AppCard key={day.dateIso} onClick={() => setDetailDay(day)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700 }}>{day.dateLabel}</span>
                    {day.dateIso === selectedDateIso && <StatusBadge status="Active" />}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4, color: day.absentCount > 0 ? 'var(--m-red)' : 'var(--m-muted)' }}>
                    {day.absentCount === 0 ? `All ${day.totalCount} students present` : `Absent: ${absentNames.join(', ')}`}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>{day.presentCount}/{day.totalCount}</div>
                  <div className="mob-muted" style={{ fontSize: 12, fontWeight: 600 }}>{day.pct}%</div>
                </div>
                <Icon name="chevron" size={18} color="var(--m-muted)" />
              </div>
            </AppCard>
          );
        })
      )}

      {detailDay && (
        <div className="mob-overlay sheet" onClick={() => setDetailDay(null)}>
          <div className="mob-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mob-sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{detailDay.dateLabel}</div>
                <div className="mob-muted" style={{ fontSize: 12.5 }}>
                  {detailDay.presentCount}/{detailDay.totalCount} Present ({detailDay.pct}%) · {detailDay.absentCount} Absent
                </div>
              </div>
              <button
                type="button"
                className="mob-btn tonal sm"
                onClick={() => {
                  setSelectedDateIso(detailDay.dateIso);
                  setDraft({});
                  setDetailDay(null);
                }}
              >
                Load Date
              </button>
            </div>
            <div style={{ overflowY: 'auto', marginTop: 4 }}>
              {roster.map((s, idx) => (
                <div
                  key={s.id}
                  style={{
                    padding: '10px 0',
                    borderBottom: idx < roster.length - 1 ? '1px solid var(--m-border)' : 'none',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Roll {s.roll} · {s.name}</span>
                  <StatusBadge status={detailDay.marks[s.id] || 'Present'} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TeacherHomeworkTab() {
  const store = useMobileStore();
  const t = store.currentTeacher;
  const [cls, setCls] = useState(t.assignedClasses[0]);
  const [title, setTitle] = useState('');

  const handlePublish = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      store.showToast('Please enter a homework title');
      return;
    }
    store.publishHomework({ cls, title, due: '30 Nov 2026' });
    setTitle('');
    store.showToast('Homework published to students');
  };

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">Publish Homework</h2>
      <AppCard>
        <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="mob-field">
            <label>Class</label>
            <select className="mob-select" value={cls} onChange={(e) => setCls(e.target.value)}>
              {t.assignedClasses.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <div className="mob-field">
            <label>Assignment Title</label>
            <input className="mob-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Algebra Practice Sheet" />
          </div>
          <button type="submit" className="mob-btn">Publish Homework</button>
        </form>
      </AppCard>

      {store.teacherHomework.map((hw) => (
        <AppCard key={hw.id}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <b>{hw.title}</b>
            <StatusBadge status={hw.cls} />
          </div>
          <div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>{hw.subject} · Due {hw.due}</div>
        </AppCard>
      ))}
    </div>
  );
}

function TeacherMoreTab({ pushDetail }) {
  const store = useMobileStore();
  const items = [
    { label: 'Marks Entry', icon: 'star', screen: 'marks' },
    { label: 'Parent Diary', icon: 'book', screen: 'diary' },
    { label: 'Leave Requests', icon: 'leave', screen: 'leave' },
    { label: 'My Timetable', icon: 'clock', screen: 'timetable' },
    { label: 'School Notices', icon: 'notice', screen: 'notices' },
  ];

  return (
    <div className="mob-scroll">
      <h2 className="mob-title">Faculty Tools</h2>
      <AppCard>
        {items.map((it, i) => (
          <div
            key={it.screen}
            onClick={() => pushDetail({ screen: it.screen })}
            style={{
              padding: '12px 0',
              borderBottom: i < items.length - 1 ? '1px solid var(--m-border)' : 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
            }}
          >
            <Icon name={it.icon} size={20} color="var(--m-red)" />
            <span style={{ flex: 1, fontWeight: 600 }}>{it.label}</span>
            <Icon name="chevron" size={18} color="var(--m-muted)" />
          </div>
        ))}
      </AppCard>
      <button type="button" className="mob-btn" onClick={store.signOut}>Sign Out</button>
    </div>
  );
}

function TeacherDetailView({ detail, onBack }) {
  const store = useMobileStore();
  const t = store.currentTeacher;
  const [cls, setCls] = useState(detail.cls || t.assignedClasses[0]);
  const [exam, setExam] = useState(EXAM_LIST[1]);
  const [markDraft, setMarkDraft] = useState({});
  const [diaryText, setDiaryText] = useState('');
  const [leaveType, setLeaveType] = useState('Casual');
  const [leaveDate, setLeaveDate] = useState('');

  if (detail.screen === 'roster') {
    const roster = store.rosterFor(cls);
    return (
      <>
        <NavHeader title={`${cls} · Students`} onBack={onBack} />
        <div className="mob-scroll">
          <AppCard>
            {roster.map((s, i) => (
              <div key={s.id} style={{ padding: '10px 0', borderBottom: i < roster.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="mob-avatar" style={{ background: 'var(--m-panel2)', color: 'var(--m-text)' }}>{s.roll}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{s.name}</div>
                  <div className="mob-muted" style={{ fontSize: 12 }}>{s.guardian} · {s.phone}</div>
                </div>
                <b>{s.attendance}%</b>
              </div>
            ))}
          </AppCard>
        </div>
      </>
    );
  }

  if (detail.screen === 'marks') {
    const roster = store.rosterFor(cls);
    const saveMarks = () => {
      const scores = {};
      roster.forEach((s) => {
        scores[s.id] = markDraft[s.id] ?? store.markFor(exam, cls, s.id);
      });
      store.saveClassMarks(exam, cls, scores);
      store.showToast(`Marks saved for ${cls} (${exam})`);
    };
    return (
      <>
        <NavHeader title={`Marks Entry · ${t.subject}`} onBack={onBack} />
        <div className="mob-scroll">
          <div className="mob-row2">
            <div className="mob-field">
              <label>Class</label>
              <select className="mob-select" value={cls} onChange={(e) => { setCls(e.target.value); setMarkDraft({}); }}>
                {t.assignedClasses.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div className="mob-field">
              <label>Exam</label>
              <select className="mob-select" value={exam} onChange={(e) => { setExam(e.target.value); setMarkDraft({}); }}>
                {EXAM_LIST.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
          </div>
          <AppCard>
            {roster.map((s, i) => (
              <div key={s.id} style={{ padding: '8px 0', borderBottom: i < roster.length - 1 ? '1px solid var(--m-border)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontWeight: 600 }}>Roll {s.roll} · {s.name}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="mob-input"
                  style={{ width: 78, textAlign: 'center', padding: '7px 8px' }}
                  value={markDraft[s.id] ?? store.markFor(exam, cls, s.id)}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    setMarkDraft((p) => ({ ...p, [s.id]: n }));
                  }}
                />
              </div>
            ))}
          </AppCard>
          <button type="button" className="mob-btn" onClick={saveMarks}>Save Marks</button>
        </div>
      </>
    );
  }

  if (detail.screen === 'diary') {
    const sendNote = (e) => {
      e.preventDefault();
      if (!diaryText.trim()) {
        store.showToast('Please enter a message');
        return;
      }
      store.sendDiaryNote({ cls, text: diaryText });
      setDiaryText('');
      store.showToast('Diary note sent to parents');
    };
    return (
      <>
        <NavHeader title="Parent Diary" onBack={onBack} />
        <div className="mob-scroll">
          <AppCard>
            <form onSubmit={sendNote} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="mob-field">
                <label>Class</label>
                <select className="mob-select" value={cls} onChange={(e) => setCls(e.target.value)}>
                  {t.assignedClasses.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
              <div className="mob-field">
                <label>Note for Parents</label>
                <textarea rows={3} className="mob-textarea" value={diaryText} onChange={(e) => setDiaryText(e.target.value)} />
              </div>
              <button type="submit" className="mob-btn">Send Note</button>
            </form>
          </AppCard>
          {store.teacherDiary.map((n) => (
            <AppCard key={n.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>{n.cls}</b>
                <StatusBadge status={n.subject} />
              </div>
              <div style={{ marginTop: 6 }}>{n.text}</div>
              <div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>{n.date}</div>
            </AppCard>
          ))}
        </div>
      </>
    );
  }

  if (detail.screen === 'leave') {
    const submitLeave = (e) => {
      e.preventDefault();
      if (!leaveDate.trim()) {
        store.showToast('Please enter leave date');
        return;
      }
      store.applyTeacherLeave({ type: leaveType, from: leaveDate.trim(), to: leaveDate.trim() });
      setLeaveDate('');
      store.showToast('Leave submitted to Principal');
    };
    return (
      <>
        <NavHeader title="Leave Management" onBack={onBack} />
        <div className="mob-scroll">
          <AppCard>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Apply for Leave</div>
            <form onSubmit={submitLeave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="mob-field">
                <label>Leave Type</label>
                <select className="mob-select" value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                  <option>Casual</option><option>Medical</option><option>Earned</option>
                </select>
              </div>
              <div className="mob-field">
                <label>Date (e.g. 28 Nov 2026)</label>
                <input className="mob-input" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} />
              </div>
              <button type="submit" className="mob-btn">Submit Application</button>
            </form>
          </AppCard>
          <AppCard>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>My Leave History</div>
            {store.myStaffLeaves.map((l) => (
              <div key={l.id} style={{ padding: '8px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{l.type} Leave</div>
                  <div className="mob-muted" style={{ fontSize: 12 }}>{l.from} to {l.to}</div>
                </div>
                <StatusBadge status={l.status} />
              </div>
            ))}
          </AppCard>
          {t.classTeacherOf.length > 0 && (
            <AppCard>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>Student Leaves ({t.classTeacherOf.join(', ')})</div>
              {store.classTeacherStudentLeaves.length === 0 && (
                <div className="mob-muted">No pending student requests.</div>
              )}
              {store.classTeacherStudentLeaves.map((l) => (
                <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--m-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{l.from} to {l.to}</div>
                    <div className="mob-muted" style={{ fontSize: 12 }}>{l.reason}</div>
                  </div>
                  {l.status === 'Pending' ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="mob-btn tonal sm" onClick={() => store.updateStudentLeaveStatus(l.id, 'Approved')}>Approve</button>
                      <button type="button" className="mob-btn outline sm" onClick={() => store.updateStudentLeaveStatus(l.id, 'Rejected')}>Reject</button>
                    </div>
                  ) : (
                    <StatusBadge status={l.status} />
                  )}
                </div>
              ))}
            </AppCard>
          )}
        </div>
      </>
    );
  }

  if (detail.screen === 'timetable') {
    return (
      <>
        <NavHeader title="My Timetable" onBack={onBack} />
        <div className="mob-scroll">
          {DAYS.map((day, di) => (
            <AppCard key={day}>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{day}</div>
              {PERIOD_TIMES.map((time, pi) => (
                <div key={time} style={{ padding: '5px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="mob-muted" style={{ width: 68, fontSize: 12 }}>P{pi + 1} · {time}</span>
                  <b>{t.assignedClasses[(di + pi) % t.assignedClasses.length]}</b>
                  <span className="mob-muted" style={{ marginLeft: 'auto', fontSize: 12 }}>{t.subject}</span>
                </div>
              ))}
            </AppCard>
          ))}
        </div>
      </>
    );
  }

  const notices = SEED_NOTICES.filter((n) => n.audience !== 'Parents');
  return (
    <>
      <NavHeader title="School Notices" onBack={onBack} />
      <div className="mob-scroll">
        {notices.map((n) => (
          <AppCard key={n.id}>
            <div style={{ fontWeight: 700 }}>{n.title}</div>
            <div style={{ marginTop: 6 }}>{n.body}</div>
            <div className="mob-muted" style={{ fontSize: 12, marginTop: 4 }}>{n.date} · {n.audience}</div>
          </AppCard>
        ))}
      </div>
    </>
  );
}

export function TeacherApp() {
  const store = useMobileStore();
  const t = store.currentTeacher;
  const [tab, setTab] = useState(0);
  const [detail, setDetail] = useState(null);

  if (detail) {
    return <TeacherDetailView detail={detail} onBack={() => setDetail(null)} />;
  }

  const navItems = [
    { label: 'Home', icon: 'home' },
    { label: 'Classes', icon: 'classes' },
    { label: 'Attendance', icon: 'check' },
    { label: 'Homework', icon: 'homework' },
    { label: 'More', icon: 'more' },
  ];

  return (
    <>
      <div className="mob-appbar">
        <div className="mob-avatar">{t.name[0]}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{t.name}</div>
          <div className="mob-muted" style={{ fontSize: 11 }}>{t.subject} Faculty · Edunoxis</div>
        </div>
        <button type="button" className="mob-icon-btn" title="Toggle Theme" onClick={store.toggleTheme}>
          <Icon name={store.theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
        <button type="button" className="mob-icon-btn" title="Sign Out" onClick={store.signOut}>
          <Icon name="logout" size={18} />
        </button>
      </div>

      {tab === 0 && <TeacherHomeTab switchTab={setTab} pushDetail={setDetail} />}
      {tab === 1 && <TeacherClassesTab pushDetail={setDetail} />}
      {tab === 2 && <TeacherAttendanceTab />}
      {tab === 3 && <TeacherHomeworkTab />}
      {tab === 4 && <TeacherMoreTab pushDetail={setDetail} />}

      <nav className="mob-navbar" aria-label="Teacher Navigation">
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
