import { Component, useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { getSchoolDisplayName, getSchoolShortName, SchoolLogoAvatar } from './branding.jsx';

/** Format numeric amount in Indian Rupee currency notation. */
export const formatCurrency = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/** Visible banner shown across portals when running a public demo build (VITE_DEMO=true). */
export function DemoBanner() {
  const isDemo = typeof import.meta !== 'undefined' && import.meta.env?.VITE_DEMO === 'true';
  if (!isDemo) return null;
  return (
    <div className="demo-banner no-print" role="status">
      <strong>DEMO MODE</strong>
      <span>Sample data only — do not enter real student or personal records. (Demo Parent OTP: 1234)</span>
    </div>
  );
}

/** Trigger a client-side CSV download compatible with Microsoft Excel. */
export function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Error boundary to keep unexpected UI faults isolated. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="landing">
          <div className="card" style={{ maxWidth: 440, textAlign: 'left' }}>
            <h2>Something went wrong</h2>
            <p className="muted">An unexpected rendering error occurred. Please reload the page.</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => window.location.reload()}>Reload App</button>
              <Link className="btn ghost" to="/" onClick={() => this.setState({ error: null })}>Home</Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'dark');
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
    setTheme(next);
  };
  return (
    <button type="button" className="btn ghost sm" onClick={toggle} aria-label="Toggle color theme">
      {theme === 'dark' ? '☀ Light mode' : '☾ Dark mode'}
    </button>
  );
}

export function Card({ children, className = '', style }) {
  return <div className={`card ${className}`} style={style}>{children}</div>;
}

export function Stat({ label, value, red, hint }) {
  return (
    <Card className="stat">
      <small>{label}</small>
      <div className={`v ${red ? 'red' : ''}`}>{value}</div>
      {hint && <small style={{ display: 'block', marginTop: 4 }}>{hint}</small>}
    </Card>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <small>{subtitle}</small>}
      </div>
      <div className="grow" />
      {children}
    </div>
  );
}

const BADGE_TONES = {
  Active: 'ok',
  Paid: 'ok',
  Present: 'ok',
  Submitted: 'ok',
  Approved: 'ok',
  Returned: 'ok',
  Resolved: 'ok',
  Trial: 'warn',
  Partial: 'warn',
  Due: 'warn',
  Pending: 'warn',
  'On Leave': 'warn',
  Issued: 'warn',
  Open: 'warn',
  Expired: 'bad',
  Overdue: 'bad',
  Absent: 'bad',
  Rejected: 'bad',
};

export function Badge({ children }) {
  return <span className={`badge ${BADGE_TONES[children] || ''}`}>{children}</span>;
}

/**
 * Reusable data table with optional row click handler and client-side pagination.
 */
export function Table({ cols, rows, onRowClick, pageSize = 15, emptyMessage = 'No records found' }) {
  const [page, setPage] = useState(1);
  const totalPages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [rows.length]);

  const visible = pageSize ? rows.slice((safePage - 1) * pageSize, safePage * pageSize) : rows;

  return (
    <div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>{cols.map((c) => <th key={c.label}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {visible.length ? (
              visible.map((r, i) => (
                <tr
                  key={r.id ?? i}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {cols.map((c) => (
                    <td key={c.label} className={c.numeric ? 'num' : undefined}>
                      {c.render ? c.render(r) : r[c.key]}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={cols.length} className="muted" style={{ textAlign: 'center', padding: 24 }}>
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pageSize && rows.length > pageSize && (
        <div className="table-foot no-print">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, rows.length)} of {rows.length}
          </span>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn ghost sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
              Previous
            </button>
            <span>Page {safePage} of {totalPages}</span>
            <button type="button" className="btn ghost sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Bars({ data, unit = '' }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bar" key={d.m}>
          <span>{d.v}{unit}</span>
          <i style={{ height: `${Math.max(4, (d.v / max) * 100)}%` }} />
          <span>{d.m}</span>
        </div>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="row no-print" style={{ marginBottom: 14 }}>
          <h3 className="grow" style={{ margin: 0 }}>{title}</h3>
          <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close modal">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p style={{ marginTop: 0 }}>{message}</p>
      <div className="row">
        <button type="button" className="btn" onClick={onConfirm}>{confirmLabel}</button>
        <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}

export function Field({ label, error, hint, children }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && !error && <small className="muted" style={{ display: 'block', marginTop: 4 }}>{hint}</small>}
      {error && <div className="error-text">{error}</div>}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  return [msg ? <div className="toast" role="status">{msg}</div> : null, setMsg];
}

export function AdminLayout({ brand, sub, school, nav, base, user, onLogout, backTo = '/', backLabel = '← Switch Portal', footerAction }) {
  const [open, setOpen] = useState(false);
  const displayName = school ? getSchoolDisplayName(school, brand) : brand;
  const shortName = school ? getSchoolShortName(school) : brand;
  return (
    <div className="shell">
      <aside className={`side ${open ? 'open' : ''}`}>
        <div className="brand" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {school ? <SchoolLogoAvatar school={school} size={36} /> : <span className="dot" />}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.25 }}>{displayName}</div>
            <small>{sub}</small>
          </div>
        </div>
        <nav aria-label={sub}>
          {nav.map((n) => (
            <NavLink key={n.label} end={!n.to} to={n.to ? (base ? `${base}/${n.to}` : `/${n.to}`) : (base || '/')} onClick={() => setOpen(false)}>
              <span>{n.icon}</span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        {footerAction}
        {onLogout && <button type="button" className="btn ghost sm" onClick={onLogout}>Sign Out</button>}
        {backTo && <Link className="back" to={backTo}>{backLabel}</Link>}
        {school && (
          <div className="powered-by" style={{ marginTop: 10, textAlign: 'center' }}>
            Powered by <strong>Edunoxis</strong>
          </div>
        )}
      </aside>
      {open && <div className="side-backdrop" onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="top no-print">
          <button type="button" className="btn ghost sm menu" onClick={() => setOpen(!open)} aria-label="Toggle navigation">☰</button>
          {school && (
            <div className="top-brand" data-testid="header-school-branding">
              <SchoolLogoAvatar school={school} size={28} />
              <div style={{ minWidth: 0 }}>
                <span className="top-brand-full">{displayName}</span>
                <span className="top-brand-short">{shortName}</span>
                <small className="muted" style={{ display: 'block', fontSize: 11, lineHeight: 1.15 }}>{sub}</small>
              </div>
            </div>
          )}
          <div className="grow" />
          <ThemeToggle />
          <div className="avatar" title={sub}>{user}</div>
        </header>
        <div className="content"><Outlet /></div>
      </div>
    </div>
  );
}
