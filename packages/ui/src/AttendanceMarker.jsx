import { useEffect, useState } from 'react';
import { Badge, Card, Stat, Table, useToast } from './ui.jsx';

/**
 * Reusable class attendance marker shared by School Admin and Teacher portals.
 */
export function AttendanceMarker({
  classList,
  selectedCls,
  onSelectCls,
  studentsOf,
  attendanceRecords,
  today,
  onSave,
}) {
  const [internalCls, setInternalCls] = useState(classList[0] || '');
  const cls = selectedCls || internalCls;
  const setCls = (val) => {
    setInternalCls(val);
    if (onSelectCls) onSelectCls(val);
  };
  const [date, setDate] = useState(today);
  const [q, setQ] = useState('');
  const [marks, setMarks] = useState({});
  const [toast, setToast] = useToast();

  useEffect(() => {
    const saved = attendanceRecords[date]?.[cls];
    setMarks(saved ? { ...saved } : {});
  }, [date, cls, attendanceRecords]);

  if (!cls) {
    return (
      <Card>
        <p className="muted">No classes available to mark attendance.</p>
      </Card>
    );
  }

  const list = studentsOf(cls);
  const filtered = list.filter((s) => (s.name + s.roll).toLowerCase().includes(q.toLowerCase()));
  const status = (id) => marks[id] || 'Present';
  const absent = list.filter((s) => status(s.id) === 'Absent').length;
  const alreadySaved = Boolean(attendanceRecords[date]?.[cls]);

  const markAllPresent = () => {
    const m = {};
    list.forEach((s) => { m[s.id] = 'Present'; });
    setMarks(m);
  };

  const save = () => {
    const full = {};
    list.forEach((s) => { full[s.id] = status(s.id); });
    onSave(date, cls, full);
    setToast(`Attendance saved for ${cls} (${date})${absent ? ` · ${absent} absent parent alert(s) queued` : ''}`);
  };

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        {classList.length > 1 ? (
          <select className="fit" value={cls} onChange={(e) => setCls(e.target.value)}>
            {classList.map((c) => <option key={c}>{c}</option>)}
          </select>
        ) : (
          <b>{cls}</b>
        )}
        <input className="fit" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <input className="search" placeholder="Filter student" value={q} onChange={(e) => setQ(e.target.value)} />
        <Badge>{alreadySaved ? 'Submitted' : 'Pending'}</Badge>
        <div className="grow" />
        <button type="button" className="btn ghost sm" onClick={markAllPresent}>Mark All Present</button>
        <button type="button" className="btn" onClick={save}>Save Attendance</button>
      </div>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Total Students" value={list.length} />
        <Stat label="Present" value={list.length - absent} />
        <Stat label="Absent" value={absent} red />
      </div>
      <Card>
        <Table
          pageSize={25}
          cols={[
            { label: 'Roll', key: 'roll', numeric: true },
            { label: 'Student Name', key: 'name' },
            { label: 'Status', render: (r) => <Badge>{status(r.id)}</Badge> },
            {
              label: 'Mark',
              render: (r) => {
                const st = status(r.id);
                return (
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className={`btn sm ${st === 'Present' ? '' : 'ghost'}`}
                      onClick={() => setMarks({ ...marks, [r.id]: 'Present' })}
                    >
                      P
                    </button>
                    <button
                      type="button"
                      className={`btn sm ${st === 'Absent' ? '' : 'ghost'}`}
                      onClick={() => setMarks({ ...marks, [r.id]: 'Absent' })}
                    >
                      A
                    </button>
                  </div>
                );
              },
            },
          ]}
          rows={filtered}
        />
      </Card>
      {toast}
    </>
  );
}
