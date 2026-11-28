import { useEffect, useMemo, useState } from 'react';
import {
  AttendanceMarker,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHead,
  PaginationBar,
  Stat,
  getSchoolLabels,
  useToast,
} from '@school/ui';
import { TODAY, usePortalAuth } from '@school/store';
import {
  useSchoolAttendanceAbsentees,
  useSchoolAttendanceClassDetail,
  useSchoolAttendanceMonth,
  useSchoolAttendanceOverview,
  useSchoolAttendanceTrend,
  useSchoolClasses,
  useSchoolMutations,
} from './SchoolStore.jsx';

function shiftIsoDate(iso, deltaDays) {
  const [y, m, d] = String(iso || TODAY).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function formatReadableDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatShortTime(isoTimestamp) {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function percentToneColor(pct) {
  if (pct == null) return 'var(--muted)';
  if (pct >= 85) return '#10b981';
  if (pct >= 75) return '#f59e0b';
  return 'var(--red)';
}

function StatusChip({ status }) {
  if (status === 'MARKED') {
    return <span className="att-chip ok"><span aria-hidden="true">✓</span> Marked</span>;
  }
  if (status === 'PARTIAL') {
    return <span className="att-chip warn"><span aria-hidden="true">◐</span> Partial</span>;
  }
  return <span className="att-chip bad"><span aria-hidden="true">○</span> Not marked yet</span>;
}

function CardHeader({ title, subtitle }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
      {subtitle && <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{subtitle}</div>}
    </div>
  );
}

function AttendanceRing({ percent }) {
  const safePct = Math.max(0, Math.min(100, Number(percent) || 0));
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safePct / 100) * circumference;
  const color = percentToneColor(percent);

  return (
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        stroke="var(--panel2)"
        strokeWidth="5"
      />
      <circle
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 26 26)"
      />
    </svg>
  );
}

function AttendanceKpis({ summary }) {
  const lateLeave = (summary.late || 0) + (summary.leave || 0);
  const pct = summary.attendancePercent || 0;
  const pctColor = percentToneColor(pct);

  return (
    <div className="att-kpis">
      <Stat
        label="Total Students"
        value={summary.totalStudents}
        hint={`${summary.classesTotal} ${summary.classesTotal === 1 ? 'class' : 'classes'}`}
      />
      <Stat
        label="Present"
        value={summary.present}
        hint="Marked present"
      />
      <Stat
        label="Absent"
        value={summary.absent}
        red={summary.absent > 0}
        hint="Marked absent"
      />
      <Stat
        label="Late / On Leave"
        value={lateLeave}
        hint={`Not marked: ${summary.notMarkedStudents || 0}`}
      />
      <Card className="stat att-kpi-pct" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <small>Attendance %</small>
            <div className="v" style={{ color: pctColor }}>{pct}%</div>
          </div>
          <AttendanceRing percent={pct} />
        </div>
        <div className="att-pct-bar" aria-label={`Whole school attendance ${pct}%`}>
          <i style={{ width: `${Math.min(100, pct)}%`, background: pctColor }} />
        </div>
      </Card>
    </div>
  );
}

function PendingClassesBanner({ summary, onFilterPending }) {
  const pending = summary.classesPending || 0;
  const allDone = pending === 0 && summary.classesTotal > 0;
  const label = allDone
    ? `All ${summary.classesTotal} classes have marked attendance.`
    : `${summary.classesMarked} of ${summary.classesTotal} classes have marked attendance. ${pending} ${pending === 1 ? 'class is' : 'classes are'} pending`;

  return (
    <button
      type="button"
      className={`att-pending-banner ${allDone ? 'all-ok' : ''}`}
      onClick={() => {
        if (!allDone) onFilterPending();
      }}
      disabled={allDone}
    >
      <span>
        <span aria-hidden="true" style={{ marginRight: 8 }}>{allDone ? '✓' : '⚠'}</span>
        {label}
      </span>
      {!allDone && (
        <span className="no-print" style={{ fontSize: 12, textDecoration: 'underline' }}>
          Show pending classes →
        </span>
      )}
    </button>
  );
}

const CLASS_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'MARKED', label: 'Marked' },
  { id: 'PARTIAL', label: 'Partial' },
  { id: 'NOT_MARKED', label: 'Not marked yet' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'LOW', label: 'Low (<75%)' },
];

function ClassOverviewSection({
  classes,
  labels,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  sortBy,
  onSortChange,
  onSelectClass,
}) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (classes || []).filter((c) => {
      if (filter === 'MARKED' && c.markedStatus !== 'MARKED') return false;
      if (filter === 'PARTIAL' && c.markedStatus !== 'PARTIAL') return false;
      if (filter === 'NOT_MARKED' && c.markedStatus !== 'NOT_MARKED') return false;
      if (filter === 'PENDING' && c.markedStatus === 'MARKED') return false;
      if (filter === 'LOW' && (c.percent == null || c.percent >= 75)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.classTeacher?.name || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'pctAsc') {
        const ap = a.percent == null ? 999 : a.percent;
        const bp = b.percent == null ? 999 : b.percent;
        return ap - bp || a.name.localeCompare(b.name);
      }
      if (sortBy === 'absentDesc') {
        return b.absent - a.absent || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [classes, filter, search, sortBy]);

  const unitLabel = labels?.unit || 'Class';
  const unitPluralLabel = labels?.unitPlural || 'Classes';
  const unitTeacherLabel = labels?.unitTeacher || 'Class Teacher';

  return (
    <Card>
      <CardHeader
        title={`${unitPluralLabel} Overview`}
        subtitle={`${filtered.length} of ${(classes || []).length} ${unitPluralLabel.toLowerCase()} shown`}
      />
      <div className="att-toolbar no-print" style={{ marginBottom: 14, justifyContent: 'space-between' }}>
        <div className="pills" style={{ flexWrap: 'wrap' }} role="group" aria-label="Filter classes by attendance status">
          {CLASS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={filter === f.id ? 'on' : ''}
              onClick={() => onFilterChange(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="att-toolbar">
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search class or teacher..."
            aria-label="Search class or teacher"
            style={{ width: 200, maxWidth: '100%' }}
          />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort classes"
            style={{ width: 175, maxWidth: '100%' }}
          >
            <option value="name">Sort: Class name</option>
            <option value="pctAsc">Sort: Lowest % first</option>
            <option value="absentDesc">Sort: Most absent</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No classes match your filter"
          subtitle="Try selecting All classes or clearing the search box."
        />
      ) : (
        <>
          <div className="att-table-desktop">
            <table>
              <thead>
                <tr>
                  <th>{unitLabel} &amp; {unitTeacherLabel}</th>
                  <th>Total</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Unmarked</th>
                  <th>Attendance %</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th className="no-print">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const pctColor = percentToneColor(c.percent);
                  return (
                    <tr
                      key={c.classId}
                      onClick={() => onSelectClass(c.classId)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>
                        <strong>{c.name}</strong>
                        <div className="muted" style={{ fontSize: 11.5 }}>{c.classTeacher?.name || 'Unassigned'}</div>
                      </td>
                      <td>{c.studentCount}</td>
                      <td>{c.present}</td>
                      <td>{c.absent}</td>
                      <td>{c.notMarkedStudents}</td>
                      <td>
                        {c.markedStatus === 'NOT_MARKED' || c.percent == null ? (
                          <span className="muted">—</span>
                        ) : (
                          <div className="att-pct-cell">
                            <span style={{ fontWeight: 700, minWidth: 36, color: pctColor }}>
                              {c.percent}%
                            </span>
                            <div className="att-pct-bar">
                              <i style={{ width: `${Math.min(100, c.percent)}%`, background: pctColor }} />
                            </div>
                          </div>
                        )}
                      </td>
                      <td><StatusChip status={c.markedStatus} /></td>
                      <td className="muted">
                        {c.markedAt ? `${c.markedBy || 'Staff'} · ${formatShortTime(c.markedAt)}` : '—'}
                      </td>
                      <td className="no-print" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => onSelectClass(c.classId)}
                        >
                          View / Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="att-cards-mobile no-print">
            {filtered.map((c) => {
              const pctColor = percentToneColor(c.percent);
              return (
                <Card key={c.classId} style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <strong>{c.name}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {c.classTeacher?.name || 'Unassigned teacher'}
                      </div>
                    </div>
                    <StatusChip status={c.markedStatus} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, gap: 8, flexWrap: 'wrap' }}>
                    <span>Total: <strong>{c.studentCount}</strong></span>
                    <span>Present: <strong>{c.present}</strong></span>
                    <span>Absent: <strong>{c.absent}</strong></span>
                    <span style={{ fontWeight: 700, color: c.markedStatus === 'NOT_MARKED' ? 'var(--muted)' : pctColor }}>
                      {c.markedStatus === 'NOT_MARKED' || c.percent == null ? '—' : `${c.percent}%`}
                    </span>
                  </div>
                  {c.markedStatus !== 'NOT_MARKED' && c.percent != null && (
                    <div className="att-pct-bar">
                      <i style={{ width: `${Math.min(100, c.percent)}%`, background: pctColor }} />
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => onSelectClass(c.classId)}
                    style={{ width: '100%' }}
                  >
                    View students & edit
                  </button>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}

function ClassDetailDrawer({ classId, date, onClose, canEdit, onSavedToast }) {
  const detailQuery = useSchoolAttendanceClassDetail(classId, date);
  const { saveAttendance } = useSchoolMutations();
  const [editing, setEditing] = useState(false);
  const [draftMarks, setDraftMarks] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setEditing(false);
    setConfirmOpen(false);
    setSearch('');
  }, [classId, date]);

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        if (confirmOpen) setConfirmOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmOpen, onClose]);

  const data = detailQuery.data;
  const summary = data?.classSummary;
  const students = data?.students || [];

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.admNo || '').toLowerCase().includes(q) ||
        String(s.roll || '').includes(q)
    );
  }, [students, search]);

  const markerStudents = useMemo(
    () =>
      students.map((s) => ({
        id: s.studentId,
        roll: s.roll,
        name: s.name,
        admNo: s.admNo,
      })),
    [students]
  );

  const startEditing = () => {
    const next = {};
    for (const s of students) {
      next[s.studentId] = s.status === 'ABSENT' ? 'A' : 'P';
    }
    setDraftMarks(next);
    setEditing(true);
  };

  const draftStats = useMemo(() => {
    let p = 0;
    let a = 0;
    for (const s of markerStudents) {
      if (draftMarks[s.id] === 'A') a += 1;
      else p += 1;
    }
    return { p, a };
  }, [markerStudents, draftMarks]);

  const handleConfirmSave = async () => {
    const marks = {};
    for (const s of markerStudents) {
      marks[s.id] = draftMarks[s.id] === 'A' ? 'ABSENT' : 'PRESENT';
    }
    try {
      await saveAttendance.mutateAsync({ classId, date, marks });
      setConfirmOpen(false);
      setEditing(false);
      onSavedToast(`Saved attendance for ${summary?.name || 'class'} (${date})`);
    } catch (err) {
      onSavedToast(err?.message || 'Could not save attendance', 'err');
      setConfirmOpen(false);
    }
  };

  return (
    <div
      className="att-drawer-backdrop no-print"
      onClick={() => {
        if (!confirmOpen) onClose();
      }}
    >
      <div
        className="att-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={summary ? `${summary.name} attendance details` : 'Class attendance details'}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0 }}>{summary?.name || 'Class Details'}</h2>
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
              {formatReadableDate(date)} · {summary?.classTeacher?.name || 'Unassigned teacher'}
            </div>
          </div>
          <button type="button" className="btn ghost sm" onClick={onClose}>
            ✕ Close
          </button>
        </div>

        {detailQuery.isLoading ? (
          <LoadingState label="Loading class register..." />
        ) : detailQuery.isError ? (
          <ErrorState
            error={detailQuery.error}
            onRetry={() => detailQuery.refetch()}
          />
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <StatusChip status={summary?.markedStatus} />
              <div style={{ fontSize: 12.5, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <span>Total: <strong>{summary?.studentCount ?? 0}</strong></span>
                <span>Present: <strong>{summary?.present ?? 0}</strong></span>
                <span>Absent: <strong>{summary?.absent ?? 0}</strong></span>
                <span>Not marked: <strong>{summary?.notMarkedStudents ?? 0}</strong></span>
              </div>
            </div>

            {canEdit && students.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {!editing ? (
                  <button type="button" className="btn sm" onClick={startEditing}>
                    Edit attendance
                  </button>
                ) : (
                  <button type="button" className="btn ghost sm" onClick={() => setEditing(false)}>
                    Cancel editing
                  </button>
                )}
                {summary?.markedAt && (
                  <span className="muted" style={{ fontSize: 12 }}>
                    Last updated by {summary.markedBy || 'Staff'} at {formatShortTime(summary.markedAt)}
                  </span>
                )}
              </div>
            )}

            {editing ? (
              <AttendanceMarker
                students={markerStudents}
                attendance={draftMarks}
                onToggle={(id) =>
                  setDraftMarks((prev) => ({ ...prev, [id]: prev[id] === 'A' ? 'P' : 'A' }))
                }
                onMarkAll={(val) => {
                  const next = {};
                  for (const s of markerStudents) next[s.id] = val;
                  setDraftMarks(next);
                }}
                onSave={() => setConfirmOpen(true)}
                saveLabel={saveAttendance.isPending ? 'Saving...' : 'Review & Save Attendance'}
              />
            ) : (
              <>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student name or roll no..."
                  aria-label="Search student in class"
                />
                {filteredStudents.length === 0 ? (
                  <EmptyState title="No students found" subtitle="No enrolled students match this query." />
                ) : (
                  <div>
                    {filteredStudents.map((s) => {
                      const isAbsent = s.status === 'ABSENT';
                      const isPresent = s.status === 'PRESENT';
                      return (
                        <div
                          key={s.studentId}
                          className={`list-item ${isAbsent ? 'att-row-absent' : ''}`}
                          style={{ alignItems: 'flex-start', gap: 10 }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600 }}>
                              {s.roll != null ? `#${s.roll} · ` : ''}{s.name}
                            </div>
                            <div className="muted" style={{ fontSize: 12 }}>
                              Adm {s.admNo}
                              {s.guardianName ? ` · Guardian: ${s.guardianName}` : ''}
                            </div>
                            {s.guardianPhone && (
                              <div style={{ fontSize: 12, marginTop: 2 }}>
                                <a href={`tel:${s.guardianPhone}`}>{s.guardianPhone}</a>
                              </div>
                            )}
                            {s.note && (
                              <div style={{ marginTop: 4 }}>
                                <span className="att-chip ok">{s.note}</span>
                              </div>
                            )}
                          </div>
                          <div>
                            {isPresent && <span className="att-chip ok">✓ Present</span>}
                            {isAbsent && <span className="att-chip bad">✕ Absent</span>}
                            {!isPresent && !isAbsent && <span className="att-chip warn">○ Not marked</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {confirmOpen && (
        <ConfirmModal
          title="Confirm Attendance Update"
          message={`Save attendance for ${summary?.name || 'this class'} on ${formatReadableDate(date)}? (${draftStats.p} Present, ${draftStats.a} Absent)`}
          confirmLabel={saveAttendance.isPending ? 'Saving...' : 'Confirm & Save'}
          onConfirm={handleConfirmSave}
          onClose={() => setConfirmOpen(false)}
        />
      )}
    </div>
  );
}

function AbsentTodayTab({ date, classes, onSelectClass, onToast }) {
  const { client } = usePortalAuth();
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState('');
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [date, classId, search]);

  const query = useSchoolAttendanceAbsentees(
    { date, classId, q: search.trim(), page },
    true
  );

  const absentees = query.data?.absentees || [];
  const pagination = query.data?.pagination || { page: 1, limit: 50, total: 0, totalPages: 1 };

  const grouped = useMemo(() => {
    const map = new Map();
    for (const row of absentees) {
      if (!map.has(row.classId)) {
        map.set(row.classId, { classId: row.classId, className: row.className, items: [] });
      }
      map.get(row.classId).items.push(row);
    }
    return [...map.values()];
  }, [absentees]);

  const handleDownloadCsv = async () => {
    setDownloading(true);
    try {
      const blob = await client.downloadBlob('/api/v1/school/attendance/absentees.csv', {
        query: {
          date,
          classId: classId || undefined,
          q: search.trim() || undefined,
        },
      });
      triggerBlobDownload(blob, `absent-students-${date}.csv`);
      onToast('Absent students CSV downloaded');
    } catch (err) {
      onToast(err?.message || 'Could not download absent CSV', 'err');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Absent Students"
        subtitle={`${pagination.total} absent student${pagination.total === 1 ? '' : 's'} on ${formatReadableDate(date)}`}
      />
      <div className="att-toolbar no-print" style={{ marginBottom: 14, justifyContent: 'space-between' }}>
        <div className="att-toolbar">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, adm no, guardian..."
            aria-label="Search absent students"
            style={{ width: 220, maxWidth: '100%' }}
          />
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            aria-label="Filter absent students by class"
            style={{ width: 170, maxWidth: '100%' }}
          >
            <option value="">All classes</option>
            {(classes || []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn ghost sm"
          onClick={handleDownloadCsv}
          disabled={downloading}
        >
          {downloading ? 'Downloading...' : 'Download absent list (CSV)'}
        </button>
      </div>

      {query.isLoading ? (
        <LoadingState label="Loading absent students..." />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : absentees.length === 0 ? (
        <EmptyState
          title="No absent students recorded"
          subtitle="No students are marked absent for the current date and filter."
        />
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {grouped.map((g) => (
              <div
                key={g.classId}
                style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                  <strong>{g.className} ({g.items.length} absent)</strong>
                  <button
                    type="button"
                    className="btn ghost sm no-print"
                    onClick={() => onSelectClass(g.classId, date)}
                  >
                    Open class
                  </button>
                </div>
                <div>
                  {g.items.map((st) => (
                    <div key={st.studentId} className="list-item att-row-absent" style={{ gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div style={{ fontWeight: 600 }}>
                          {st.roll != null ? `#${st.roll} · ` : ''}{st.name}
                        </div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          Adm {st.admNo} · Guardian: {st.guardianName || '—'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {st.note && <span className="att-chip ok">{st.note}</span>}
                        {st.guardianPhone && (
                          <a className="btn ghost sm" href={`tel:${st.guardianPhone}`}>
                            Call {st.guardianPhone}
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <PaginationBar
            pagination={pagination}
            onPageChange={(nextPage) => setPage(nextPage)}
          />
        </>
      )}
    </Card>
  );
}

function TrendSvgChart({ days }) {
  if (!days || days.length === 0) {
    return <EmptyState title="No trend data yet" subtitle="Mark attendance to see daily attendance patterns." />;
  }
  const width = Math.max(480, days.length * 24);
  const height = 190;
  const padX = 28;
  const padY = 22;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const stepX = days.length > 1 ? plotW / (days.length - 1) : plotW / 2;
  const barW = Math.min(18, Math.max(6, Math.floor(plotW / Math.max(days.length * 1.6, 1))));

  const points = days.map((d, idx) => {
    const x = days.length === 1 ? padX + plotW / 2 : padX + idx * stepX;
    const pct = Math.max(0, Math.min(100, d.attendancePercent || 0));
    const y = padY + plotH - (pct / 100) * plotH;
    return { ...d, x, y, pct };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Daily attendance trend chart"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={4} y={y + 3} fontSize="10" fill="var(--muted)">{tick}%</text>
            </g>
          );
        })}
        {points.map((p, idx) => {
          const barH = Math.max(2, (p.pct / 100) * plotH);
          const color = p.totalMarked === 0 ? 'var(--panel2)' : percentToneColor(p.pct);
          const showLabel = days.length <= 10 || idx === 0 || idx === days.length - 1 || idx % 5 === 0;
          return (
            <g key={p.date}>
              <rect
                x={p.x - barW / 2}
                y={padY + plotH - barH}
                width={barW}
                height={barH}
                rx="3"
                fill={color}
                opacity="0.72"
              >
                <title>{`${p.date}: ${p.pct}% (${p.present} present, ${p.absent} absent)`}</title>
              </rect>
              {showLabel && (
                <text
                  x={p.x}
                  y={height - 4}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="var(--muted)"
                >
                  {p.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--red)"
            strokeWidth="2"
            points={polyline}
          />
        )}
        {points.map((p) => (
          <circle key={`dot-${p.date}`} cx={p.x} cy={p.y} r="3" fill="var(--red)">
            <title>{`${p.date}: ${p.pct}%`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

function heatmapCellClass(cell) {
  if (!cell || cell.percent == null) return 'att-hm-none';
  if (cell.percent >= 90) return 'att-hm-high';
  if (cell.percent >= 75) return 'att-hm-mid';
  if (cell.percent >= 60) return 'att-hm-low';
  return 'att-hm-bad';
}

function TrendsAndHeatmapTab({ date, onSelectClassDate }) {
  const [rangeDays, setRangeDays] = useState(7);
  const [month, setMonth] = useState(date.slice(0, 7));

  useEffect(() => {
    setMonth(date.slice(0, 7));
  }, [date]);

  const from = shiftIsoDate(date, -(rangeDays - 1));
  const trendQuery = useSchoolAttendanceTrend(from, date, true);
  const monthQuery = useSchoolAttendanceMonth(month, true);

  const days = trendQuery.data?.days || [];
  const markedDays = days.filter((d) => d.totalMarked > 0);
  const avgPct = markedDays.length
    ? Math.round((markedDays.reduce((acc, d) => acc + d.attendancePercent, 0) / markedDays.length) * 10) / 10
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card>
        <CardHeader
          title="School Attendance Trend"
          subtitle={`${from} to ${date} · Average on active days: ${avgPct}%`}
        />
        <div className="att-toolbar no-print" style={{ marginBottom: 12, justifyContent: 'space-between' }}>
          <div className="pills" role="group" aria-label="Trend window">
            <button type="button" className={rangeDays === 7 ? 'on' : ''} onClick={() => setRangeDays(7)}>
              Last 7 days
            </button>
            <button type="button" className={rangeDays === 30 ? 'on' : ''} onClick={() => setRangeDays(30)}>
              Last 30 days
            </button>
          </div>
          <span className="muted" style={{ fontSize: 12 }}>
            Active days recorded: {markedDays.length} of {days.length}
          </span>
        </div>

        {trendQuery.isLoading ? (
          <LoadingState label="Loading trend chart..." />
        ) : trendQuery.isError ? (
          <ErrorState error={trendQuery.error} onRetry={() => trendQuery.refetch()} />
        ) : (
          <TrendSvgChart days={days} />
        )}
      </Card>

      <Card>
        <CardHeader
          title="Month Heat-Map Matrix"
          subtitle="Click any marked cell to inspect or edit that class register"
        />
        <div className="att-toolbar no-print" style={{ marginBottom: 12, justifyContent: 'space-between' }}>
          <div className="att-toolbar">
            <label htmlFor="att-month-picker" className="muted" style={{ fontSize: 12.5 }}>
              Month
            </label>
            <input
              id="att-month-picker"
              type="month"
              value={month}
              max={TODAY.slice(0, 7)}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              style={{ width: 155 }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 11.5 }}>
            <span className="att-chip ok">≥ 90% High</span>
            <span className="att-chip" style={{ background: 'rgba(16, 185, 129, 0.06)' }}>75–89% Steady</span>
            <span className="att-chip warn">60–74% Watch</span>
            <span className="att-chip bad">&lt; 60% Low</span>
            <span className="att-chip" style={{ color: 'var(--muted)' }}>— Not marked</span>
          </div>
        </div>

        {monthQuery.isLoading ? (
          <LoadingState label="Loading monthly heat-map..." />
        ) : monthQuery.isError ? (
          <ErrorState error={monthQuery.error} onRetry={() => monthQuery.refetch()} />
        ) : (monthQuery.data?.classes || []).length === 0 ? (
          <EmptyState title="No classes yet" subtitle="Add classes first to inspect monthly attendance." />
        ) : (
          <div className="att-heatmap-wrap">
            <table className="att-heatmap">
              <thead>
                <tr>
                  <th>Class</th>
                  {(monthQuery.data?.days || []).map((d) => (
                    <th key={d}>{d.slice(8)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(monthQuery.data?.classes || []).map((cls) => (
                  <tr key={cls.id}>
                    <td>{cls.name}</td>
                    {(monthQuery.data?.days || []).map((d) => {
                      const cell = monthQuery.data?.cells?.[cls.id]?.[d] || null;
                      const clickable = d <= TODAY;
                      return (
                        <td key={d}>
                          <button
                            type="button"
                            className={`att-hm-cell ${heatmapCellClass(cell)}`}
                            disabled={!clickable}
                            onClick={() => clickable && onSelectClassDate(cls.id, d)}
                            title={
                              cell
                                ? `${cls.name} · ${d}: ${cell.percent}% (${cell.present} present, ${cell.absent} absent)`
                                : `${cls.name} · ${d}: Not marked`
                            }
                          >
                            {cell ? Math.round(cell.percent) : '·'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function Attendance() {
  const { client, user, school } = usePortalAuth();
  const labels = getSchoolLabels(school);
  const [toast, showToast] = useToast();
  const [date, setDate] = useState(TODAY);
  const [tab, setTab] = useState('classes');
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [drawer, setDrawer] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const overviewQuery = useSchoolAttendanceOverview(date);
  const classesQuery = useSchoolClasses(true);

  const summary = overviewQuery.data?.summary || {
    totalStudents: 0,
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    notMarkedStudents: 0,
    attendancePercent: 0,
    classesTotal: 0,
    classesMarked: 0,
    classesPartial: 0,
    classesNotMarked: 0,
    classesPending: 0,
  };
  const overviewClasses = overviewQuery.data?.classes || [];
  const canEdit = user?.role === 'PRINCIPAL' || user?.role === 'CLERK';

  const handleDownloadOverviewCsv = async () => {
    setDownloading(true);
    try {
      const blob = await client.downloadBlob('/api/v1/school/attendance/overview.csv', {
        query: { date },
      });
      triggerBlobDownload(blob, `attendance-overview-${date}.csv`);
      showToast('Attendance overview CSV downloaded');
    } catch (err) {
      showToast(err?.message || 'Could not download CSV', 'err');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageHead
        title="Attendance"
        subtitle={`${formatReadableDate(date)} · Whole-school daily register`}
      >
        <div className="att-toolbar no-print">
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => setDate((d) => shiftIsoDate(d, -1))}
          >
            ← Prev
          </button>
          <input
            type="date"
            value={date}
            max={TODAY}
            aria-label="Select attendance date"
            onChange={(e) => {
              if (!e.target.value) return;
              setDate(e.target.value > TODAY ? TODAY : e.target.value);
            }}
            style={{ width: 148 }}
          />
          <button
            type="button"
            className="btn ghost sm"
            disabled={date === TODAY}
            onClick={() => setDate(TODAY)}
          >
            Today
          </button>
          <button
            type="button"
            className="btn ghost sm"
            disabled={date >= TODAY}
            onClick={() => setDate((d) => {
              const next = shiftIsoDate(d, 1);
              return next > TODAY ? TODAY : next;
            })}
          >
            Next →
          </button>
          <button
            type="button"
            className="btn ghost sm"
            onClick={handleDownloadOverviewCsv}
            disabled={downloading}
          >
            {downloading ? 'Exporting...' : 'Download CSV'}
          </button>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => window.print()}
          >
            Print
          </button>
        </div>
      </PageHead>

      {overviewQuery.isLoading ? (
        <LoadingState label="Loading school attendance overview..." />
      ) : overviewQuery.isError ? (
        <ErrorState
          error={overviewQuery.error}
          onRetry={() => overviewQuery.refetch()}
        />
      ) : (
        <>
          <AttendanceKpis summary={summary} />

          <PendingClassesBanner
            summary={summary}
            onFilterPending={() => {
              setTab('classes');
              setFilter('PENDING');
            }}
          />

          <div className="pills no-print" style={{ marginBottom: 14, flexWrap: 'wrap' }} role="tablist" aria-label="Attendance views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'classes'}
              className={tab === 'classes' ? 'on' : ''}
              onClick={() => setTab('classes')}
            >
              All {labels.unitPlural} ({summary.classesTotal})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'absentees'}
              className={tab === 'absentees' ? 'on' : ''}
              onClick={() => setTab('absentees')}
            >
              Absent Today ({summary.absent})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'trends'}
              className={tab === 'trends' ? 'on' : ''}
              onClick={() => setTab('trends')}
            >
              Trends & Month Map
            </button>
          </div>

          {tab === 'classes' && (
            <ClassOverviewSection
              classes={overviewClasses}
              labels={labels}
              filter={filter}
              onFilterChange={setFilter}
              search={search}
              onSearchChange={setSearch}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onSelectClass={(id) => setDrawer({ classId: id, date })}
            />
          )}

          {tab === 'absentees' && (
            <AbsentTodayTab
              date={date}
              classes={classesQuery.data?.classes || []}
              onSelectClass={(id, d) => setDrawer({ classId: id, date: d })}
              onToast={showToast}
            />
          )}

          {tab === 'trends' && (
            <TrendsAndHeatmapTab
              date={date}
              onSelectClassDate={(id, d) => setDrawer({ classId: id, date: d })}
            />
          )}
        </>
      )}

      {drawer && (
        <ClassDetailDrawer
          classId={drawer.classId}
          date={drawer.date}
          canEdit={canEdit}
          onClose={() => setDrawer(null)}
          onSavedToast={showToast}
        />
      )}

      {toast}
    </>
  );
}
