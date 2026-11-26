import React from 'react';

export function Icon({ name, size = 20, color = 'currentColor' }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    style: { flexShrink: 0 },
  };

  switch (name) {
    case 'home':
      return (
        <svg {...props}>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case 'rupee':
      return (
        <svg {...props}>
          <path d="M6 4h11M6 9h11M9 4c3.5 0 5 2 5 4.5S12.5 13 9 13H6l8 7" />
        </svg>
      );
    case 'homework':
      return (
        <svg {...props}>
          <path d="M4 6h12M4 12h9M4 18h6" />
          <path d="M17.5 11.5l3 3-5.5 5.5H12v-3l5.5-5.5z" />
        </svg>
      );
    case 'more':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'classes':
      return (
        <svg {...props}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'check':
      return (
        <svg {...props}>
          <path d="M9 11l3 3 8-8" />
          <path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case 'star':
      return (
        <svg {...props}>
          <polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'book':
      return (
        <svg {...props}>
          <path d="M2 5a2 2 0 0 1 2-2h6v18H4a2 2 0 0 1-2-2V5z" />
          <path d="M22 5a2 2 0 0 0-2-2h-6v18h6a2 2 0 0 0 2-2V5z" />
        </svg>
      );
    case 'leave':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M8 2v4M16 2v4M10 14l4 4M14 14l-4 4" />
        </svg>
      );
    case 'bus':
      return (
        <svg {...props}>
          <rect x="4" y="3" width="16" height="14" rx="3" />
          <path d="M4 11h16M7 17v3M17 17v3" />
          <circle cx="8" cy="14" r="1" />
          <circle cx="16" cy="14" r="1" />
        </svg>
      );
    case 'library':
      return (
        <svg {...props}>
          <path d="M4 19V5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" />
          <path d="M8 7h8M8 11h6" />
        </svg>
      );
    case 'events':
      return (
        <svg {...props}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4" />
        </svg>
      );
    case 'help':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.8-2.5 2-2.5 3.8" />
          <circle cx="12" cy="17" r="0.6" />
        </svg>
      );
    case 'notice':
      return (
        <svg {...props}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
      );
    case 'user':
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.6-3.8 5-5.5 8-5.5s6.4 1.7 8 5.5" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...props}>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5z" />
        </svg>
      );
    case 'server':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <circle cx="7" cy="7" r="0.8" />
          <circle cx="7" cy="17" r="0.8" />
        </svg>
      );
    case 'back':
      return (
        <svg {...props}>
          <path d="M15 18l-6-6 6-6" />
        </svg>
      );
    case 'chevron':
      return (
        <svg {...props}>
          <path d="M9 6l6 6-6 6" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...props}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5M21 12H9" />
        </svg>
      );
    default:
      return null;
  }
}

export function HeroBanner({ children }) {
  return <div className="mob-hero">{children}</div>;
}

export function AppCard({ children, onClick, style }) {
  return (
    <div
      className={`mob-card${onClick ? ' tap' : ''}`}
      onClick={onClick}
      style={style}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); } : undefined}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  let cls = '';
  if (['paid', 'present', 'approved', 'submitted', 'active'].includes(s)) cls = 'ok';
  else if (['partial', 'pending', 'open', 'issued', 'holiday'].includes(s)) cls = 'warn';
  else if (['overdue', 'absent', 'due', 'rejected'].includes(s)) cls = 'bad';
  return <span className={`mob-badge ${cls}`}>{status}</span>;
}

export function KeyValueRow({ label, value }) {
  return (
    <div className="mob-kv">
      <span className="mob-muted" style={{ fontSize: 13 }}>{label}</span>
      <span style={{ fontWeight: 600, fontSize: 13, textAlign: 'right' }}>{value}</span>
    </div>
  );
}

export function NavHeader({ title, onBack, right }) {
  return (
    <div className="mob-appbar">
      <button type="button" className="mob-icon-btn" onClick={onBack} aria-label="Back">
        <Icon name="back" size={20} />
      </button>
      <div style={{ flex: 1, fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {title}
      </div>
      {right}
    </div>
  );
}

export function formatRupee(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`;
}
