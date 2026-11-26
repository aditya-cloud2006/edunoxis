import { Badge, Card, Stat } from './ui.jsx';

/**
 * Reusable class attendance marker shared by School Admin and Teacher portals.
 */
export function AttendanceMarker({
  students = [],
  attendance = {},
  onToggle,
  onMarkAll,
  onSave,
  saveLabel = 'Save Attendance',
}) {
  if (!students.length) {
    return (
      <Card>
        <p className="muted">No students available to mark attendance.</p>
      </Card>
    );
  }

  const presentCount = students.filter((s) => (attendance[s.id] || 'P') === 'P').length;
  const absentCount = students.length - presentCount;

  return (
    <div>
      <div className="row" style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <Stat label="Total" value={students.length} />
        <Stat label="Present" value={presentCount} />
        <Stat label="Absent" value={absentCount} red />
      </div>
      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        {onMarkAll && (
          <>
            <button type="button" className="btn ghost sm" onClick={() => onMarkAll('P')}>
              Mark All Present
            </button>
            <button type="button" className="btn ghost sm" onClick={() => onMarkAll('A')}>
              Mark All Absent
            </button>
          </>
        )}
        <div className="grow" />
        {onSave && (
          <button type="button" className="btn" onClick={onSave}>
            {saveLabel}
          </button>
        )}
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        {students.map((s) => {
          const st = attendance[s.id] || 'P';
          const isPresent = st === 'P' || st === 'PRESENT';
          return (
            <div className="list-item" key={s.id}>
              <div className="grow">
                <b>{s.roll}. {s.name}</b>
                {s.admNo && <small className="muted">{s.admNo}</small>}
              </div>
              <Badge>{isPresent ? 'Present' : 'Absent'}</Badge>
              <button
                type="button"
                className={`btn sm ${isPresent ? '' : 'ghost'}`}
                onClick={() => onToggle?.(s.id)}
              >
                {isPresent ? 'P' : 'A'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
