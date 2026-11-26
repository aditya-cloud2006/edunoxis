import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppCard, HeroBanner, Icon, KeyValueRow, NavHeader, StatusBadge } from '../components/MobileUi.jsx';
import { TODAY, useMobileStore } from '../state/mobileStore.jsx';

export function TeacherApp() {
  const store = useMobileStore();
  const qc = useQueryClient();
  const [tab, setTab] = useState(0);
  const [classIdx, setClassIdx] = useState(0);
  const [attDraft, setAttDraft] = useState(null);
  const [hwForm, setHwForm] = useState({ title: '', dueDate: TODAY });
  const [diaryText, setDiaryText] = useState('');

  const { data: clsData } = useQuery({ queryKey: ['web-tch', 'classes'], queryFn: () => store.client.get('/api/v1/teacher/classes') });
  const allocations = clsData?.allocations || [];
  const ctClasses = clsData?.classTeacherClasses || [];
  const classes = [...new Map([...ctClasses, ...allocations.map((a) => a.cls).filter(Boolean)].map((c) => [c.id, c])).values()];
  const activeClass = classes[classIdx] || classes[0];
  const activeAlloc = allocations.find((a) => a.classId === activeClass?.id) || allocations[0];

  const { data: stuData } = useQuery({
    queryKey: ['web-tch', 'students', activeClass?.id],
    queryFn: () => store.client.get(`/api/v1/teacher/classes/${activeClass.id}/students`),
    enabled: Boolean(activeClass?.id),
  });
  const { data: attData } = useQuery({
    queryKey: ['web-tch', 'att', activeClass?.id],
    queryFn: () => store.client.get(`/api/v1/teacher/classes/${activeClass.id}/attendance`, { query: { date: TODAY } }),
    enabled: Boolean(activeClass?.id && tab === 1),
  });
  const { data: hwData } = useQuery({ queryKey: ['web-tch', 'hw'], queryFn: () => store.client.get('/api/v1/teacher/homework'), enabled: tab === 2 });
  const { data: ttData } = useQuery({ queryKey: ['web-tch', 'tt'], queryFn: () => store.client.get('/api/v1/teacher/timetable') });

  const saveAtt = useMutation({
    mutationFn: (marks) => store.client.put(`/api/v1/teacher/classes/${activeClass.id}/attendance`, { date: TODAY, marks }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['web-tch', 'att'] }); setAttDraft(null); store.showToast('Attendance saved'); },
    onError: (e) => store.showToast(e.message),
  });
  const addHw = useMutation({
    mutationFn: (b) => store.client.post('/api/v1/teacher/homework', b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['web-tch', 'hw'] }); setHwForm({ title: '', dueDate: TODAY }); store.showToast('Homework posted'); },
    onError: (e) => store.showToast(e.message),
  });
  const addDiary = useMutation({
    mutationFn: (b) => store.client.post('/api/v1/teacher/diary', b),
    onSuccess: () => { setDiaryText(''); store.showToast('Diary note published'); },
    onError: (e) => store.showToast(e.message),
  });

  const students = stuData?.students || [];
  const existingMap = Object.fromEntries((attData?.records || []).map((r) => [r.studentId, r.status]));
  const marksMap = attDraft || Object.fromEntries(students.map((s) => [s.id, existingMap[s.id] || 'PRESENT']));

  return (
    <>
      <NavHeader
        title={store.user?.name || 'Teacher'}
        right={<button type="button" className="mob-icon-btn" onClick={store.logout} title="Sign Out"><Icon name="logout" size={18} /></button>}
      />
      <div className="mob-scroll">
        {classes.length > 0 && (
          <select className="mob-input" value={classIdx} onChange={(e) => { setClassIdx(Number(e.target.value)); setAttDraft(null); }}>
            {classes.map((c, idx) => <option key={c.id} value={idx}>Class {c.name}</option>)}
          </select>
        )}

        {tab === 0 && (
          <>
            <HeroBanner>
              <div style={{ fontSize: 12, opacity: 0.78 }}>{store.school?.name}</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{store.user?.name}</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{classes.length} assigned classes · {(ttData?.slots || []).length} periods</div>
            </HeroBanner>
            <AppCard>
              <strong>Quick Diary Note ({activeClass?.name || 'Class'})</strong>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!activeClass) return;
                  addDiary.mutate({ classId: activeClass.id, subject: activeAlloc?.subject || 'General', toLabel: 'All Class', text: diaryText.trim() });
                }}
                style={{ display: 'grid', gap: 8, marginTop: 8 }}
              >
                <textarea className="mob-input" rows={2} placeholder="Write class remark…" value={diaryText} onChange={(e) => setDiaryText(e.target.value)} required />
                <button type="submit" className="mob-btn">Post Diary Note</button>
              </form>
            </AppCard>
          </>
        )}

        {tab === 1 && (
          <>
            {students.map((s) => {
              const st = marksMap[s.id] || 'PRESENT';
              return (
                <AppCard key={s.id} onClick={() => setAttDraft({ ...marksMap, [s.id]: st === 'PRESENT' ? 'ABSENT' : 'PRESENT' })}>
                  <KeyValueRow label={`${s.roll}. ${s.name}`} value={<StatusBadge status={st} />} />
                </AppCard>
              );
            })}
            {students.length > 0 && (
              <button type="button" className="mob-btn" onClick={() => saveAtt.mutate(marksMap)}>
                Save Today Attendance ({TODAY})
              </button>
            )}
          </>
        )}

        {tab === 2 && (
          <>
            {activeAlloc && (
              <form
                className="mob-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  addHw.mutate({ classId: activeAlloc.classId, subject: activeAlloc.subject, title: hwForm.title.trim(), dueDate: hwForm.dueDate });
                }}
                style={{ display: 'grid', gap: 8 }}
              >
                <strong>Assign Homework ({activeAlloc.cls?.name} · {activeAlloc.subject})</strong>
                <input className="mob-input" placeholder="Homework title" value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} required />
                <input type="date" className="mob-input" value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} required />
                <button type="submit" className="mob-btn">Publish</button>
              </form>
            )}
            {(hwData?.assignments || []).map((a) => (
              <AppCard key={a.id}><KeyValueRow label={a.title} value={<StatusBadge status={`${a._count?.submissions ?? 0} done`} />} /><div className="mob-muted" style={{ fontSize: 12 }}>{a.cls?.name} · {a.subject} · Due {a.dueDate}</div></AppCard>
            ))}
          </>
        )}
      </div>

      <div className="mob-tabbar">
        {[['Home', 'home'], ['Attend', 'calendar'], ['Homework', 'homework']].map(([lbl, ic], idx) => (
          <button key={lbl} type="button" className={tab === idx ? 'active' : ''} onClick={() => setTab(idx)}>
            <Icon name={ic} size={18} />
            <span>{lbl}</span>
          </button>
        ))}
      </div>
    </>
  );
}
