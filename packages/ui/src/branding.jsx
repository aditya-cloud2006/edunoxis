import { useEffect, useState } from 'react';

export const DEFAULT_BRAND_RED = '#e11d2e';

const DEFAULT_LABELS = {
  unit: 'Class',
  unitPlural: 'Classes',
  section: 'Section',
  unitSection: 'Class & Section',
  unitTeacher: 'Class Teacher',
  learner: 'Student',
  guardian: 'Guardian',
};

const COLLEGE_LABELS = {
  unit: 'Course',
  unitPlural: 'Courses',
  section: 'Semester',
  unitSection: 'Course & Semester',
  unitTeacher: 'Faculty Advisor',
  learner: 'Student',
  guardian: 'Guardian',
};

const COACHING_LABELS = {
  unit: 'Batch',
  unitPlural: 'Batches',
  section: 'Batch',
  unitSection: 'Course & Batch',
  unitTeacher: 'Batch Mentor',
  learner: 'Student',
  guardian: 'Guardian',
};

export function getSchoolLabels(school) {
  if (school?.labels && typeof school.labels === 'object') {
    return { ...DEFAULT_LABELS, ...school.labels };
  }
  if (school?.institutionType === 'COLLEGE') return COLLEGE_LABELS;
  if (school?.institutionType === 'COACHING') return COACHING_LABELS;
  return DEFAULT_LABELS;
}

export function getSchoolDisplayName(school, fallback = 'Edunoxis') {
  return (school?.displayName || school?.name || '').trim() || fallback;
}

export function getSchoolShortName(school) {
  if (school?.shortName && String(school.shortName).trim()) {
    return String(school.shortName).trim().slice(0, 12);
  }
  const name = getSchoolDisplayName(school, '');
  const words = name.replace(/\(.*?\)/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words.map((w) => w[0]).join('').toUpperCase().slice(0, 4);
  }
  return (name || school?.code || 'ED').slice(0, 4).toUpperCase();
}

function srgbToLinear(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function contrastWithWhite(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex.trim())) return 0;
  const h = hex.trim();
  const r = srgbToLinear(parseInt(h.slice(1, 3), 16));
  const g = srgbToLinear(parseInt(h.slice(3, 5), 16));
  const b = srgbToLinear(parseInt(h.slice(5, 7), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05);
}

export function safeBrandColor(hex) {
  if (typeof hex !== 'string') return null;
  const trimmed = hex.trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(trimmed)) return null;
  return contrastWithWhite(trimmed) >= 4.5 ? trimmed : null;
}

function darkenHex(hex, factor = 0.78) {
  const r = Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function useBrandTheme(brandColor) {
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const safe = safeBrandColor(brandColor);
    const root = document.documentElement;
    if (!safe) {
      root.style.removeProperty('--red');
      root.style.removeProperty('--accent2');
      root.style.removeProperty('--red-soft');
      return undefined;
    }
    const r = parseInt(safe.slice(1, 3), 16);
    const g = parseInt(safe.slice(3, 5), 16);
    const b = parseInt(safe.slice(5, 7), 16);
    root.style.setProperty('--red', safe);
    root.style.setProperty('--accent2', darkenHex(safe));
    root.style.setProperty('--red-soft', `rgba(${r}, ${g}, ${b}, 0.12)`);
    return () => {
      root.style.removeProperty('--red');
      root.style.removeProperty('--accent2');
      root.style.removeProperty('--red-soft');
    };
  }, [brandColor]);
}

export function useBrandDocumentTitle(school, portalLabel) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (school?.code || school?.displayName || school?.name) {
      const short = getSchoolShortName(school);
      document.title = `${short} - ${portalLabel}`;
    } else {
      document.title = `Edunoxis — ${portalLabel}`;
    }
  }, [school, portalLabel]);
}

export function useSchoolCodeLookup(client, schoolCode) {
  const [branding, setBranding] = useState(null);

  useEffect(() => {
    const clean = String(schoolCode || '').trim().toUpperCase();
    if (!client || clean.length < 3) {
      setBranding(null);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      client
        .get(`/api/v1/public/school-branding/${encodeURIComponent(clean)}`, { skipAuth: true })
        .then((res) => {
          if (active) setBranding(res?.branding || null);
        })
        .catch(() => {
          if (active) setBranding(null);
        });
    }, 240);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, schoolCode]);

  return branding;
}

export function SchoolLogoAvatar({ school, size = 38, className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoUrl = school?.logoUrl || '';

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const initials = getSchoolShortName(school).slice(0, 3);
  const bg = safeBrandColor(school?.brandColor) || 'var(--red)';
  const displayName = getSchoolDisplayName(school, 'Institution');

  if (logoUrl && !imgFailed) {
    return (
      <span
        className={`school-avatar ${className}`}
        style={{
          width: size,
          height: size,
          borderRadius: Math.max(8, Math.round(size * 0.25)),
          overflow: 'hidden',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          border: '1px solid var(--border)',
          flexShrink: 0,
        }}
      >
        <img
          src={logoUrl}
          alt={`${displayName} logo`}
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
        />
      </span>
    );
  }

  return (
    <span
      className={`school-avatar ${className}`}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(8, Math.round(size * 0.25)),
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: `linear-gradient(135deg, ${bg}, var(--accent2))`,
        color: '#ffffff',
        fontWeight: 800,
        fontSize: Math.max(11, Math.round(size * 0.34)),
        letterSpacing: '0.02em',
        flexShrink: 0,
      }}
    >
      {initials}
    </span>
  );
}

export function PreloginBrandHeader({ branding, fallbackTitle, fallbackSub }) {
  if (!branding) {
    return (
      <div className="brand" style={{ padding: 0, marginBottom: 14 }}>
        <div><span className="dot" />{fallbackTitle}</div>
        {fallbackSub && <small>{fallbackSub}</small>}
      </div>
    );
  }
  const name = getSchoolDisplayName(branding);
  return (
    <div className="prelogin-brand" data-testid="prelogin-branding">
      <SchoolLogoAvatar school={branding} size={44} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.25 }}>
          Sign in to {name}
        </div>
        <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
          {branding.tagline || `${branding.shortName || branding.code} · Powered by Edunoxis`}
        </div>
      </div>
    </div>
  );
}

export function BrandSplash({ school, portalKey = 'portal', token, children }) {
  const sessionKey = school?.code ? `edunoxis_splash_${portalKey}_${school.code}_${String(token || '').slice(-12)}` : '';
  const [visible, setVisible] = useState(() => {
    if (!sessionKey || typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(sessionKey) !== '1';
    } catch {
      return false;
    }
  });

  const dismiss = () => {
    if (sessionKey && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(sessionKey, '1');
      } catch {
        // Ignore sessionStorage failures
      }
    }
    setVisible(false);
  };

  useEffect(() => {
    if (!visible) return undefined;
    const t = setTimeout(dismiss, 1400);
    return () => clearTimeout(t);
  }, [visible, sessionKey]);

  if (!visible || !school) return children;

  const displayName = getSchoolDisplayName(school);

  return (
    <>
      <div className="brand-splash" role="status" aria-live="polite" data-testid="brand-splash">
        <div className="brand-splash-card">
          <SchoolLogoAvatar school={school} size={76} />
          <h1 style={{ margin: '14px 0 4px', fontSize: 'clamp(22px, 4vw, 30px)', textAlign: 'center' }}>
            {displayName}
          </h1>
          {school.tagline && (
            <p className="muted" style={{ margin: '0 0 12px', textAlign: 'center', fontSize: 14 }}>
              {school.tagline}
            </p>
          )}
          <button type="button" className="btn ghost sm" onClick={dismiss} style={{ marginTop: 8 }}>
            Continue →
          </button>
          <div className="powered-by" style={{ marginTop: 28 }}>
            Powered by <strong>Edunoxis</strong>
          </div>
        </div>
      </div>
      {children}
    </>
  );
}
