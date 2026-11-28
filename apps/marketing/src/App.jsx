import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { DemoBanner, ErrorBoundary } from '@school/ui';
import { PORTAL_URLS } from './config.js';
import { BrandIcon } from './components/Icons.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { LoginPage, SignupPage } from './pages/AuthPages.jsx';

const SECTIONS = [
  { id: 'services', label: 'Modules' },
  { id: 'solutions', label: 'Solutions' },
  { id: 'about', label: 'About' },
  { id: 'faq', label: 'FAQ' },
];

function MarketingThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');
  const toggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('mkt_theme', next); } catch {}
    setTheme(next);
  };
  return (
    <button type="button" className="btn ghost sm" onClick={toggle} aria-label="Toggle theme">
      {theme === 'light' ? '☾ Dark' : '☀ Light'}
    </button>
  );
}

function useSectionScroll() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (sectionId, afterClick) => {
    const scrollNow = () => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    if (afterClick) afterClick();
    if (pathname !== '/') {
      navigate('/');
      setTimeout(scrollNow, 90);
    } else {
      scrollNow();
    }
  };
}

function Navbar() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const goToSection = useSectionScroll();

  useEffect(() => {
    const updateOnScroll = () => {
      setScrolled(window.scrollY > 12);
      if (pathname !== '/') {
        setActiveSection('');
        return;
      }
      if (window.scrollY < 120) {
        setActiveSection('');
        return;
      }
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      if (nearBottom) {
        setActiveSection(SECTIONS[SECTIONS.length - 1].id);
        return;
      }
      let current = '';
      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id);
        if (el && el.getBoundingClientRect().top <= 160) {
          current = sec.id;
        }
      }
      setActiveSection(current);
    };

    updateOnScroll();
    window.addEventListener('scroll', updateOnScroll, { passive: true });
    window.addEventListener('resize', updateOnScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateOnScroll);
      window.removeEventListener('resize', updateOnScroll);
    };
  }, [pathname]);

  const handleSection = (id) => {
    setActiveSection(id);
    goToSection(id, () => setMenuOpen(false));
  };

  return (
    <div className="mkt-nav-wrap">
      <DemoBanner />
      <header className={`mkt-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="mkt-nav-inner">
          <Link to="/" className="mkt-logo" onClick={() => { setMenuOpen(false); setActiveSection(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <span className="mkt-logo-badge"><BrandIcon /></span>
            <span>Edu<span className="mkt-grad-text">noxis</span></span>
          </Link>
          <nav className="mkt-links" aria-label="Primary navigation">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={`mkt-nav-btn ${pathname === '/' && activeSection === sec.id ? 'active' : ''}`}
                onClick={() => handleSection(sec.id)}
              >
                {sec.label}
              </button>
            ))}
            <Link to="/login" className={pathname === '/login' ? 'active' : ''}>Login</Link>
            <Link to="/signup" className={pathname === '/signup' ? 'active' : ''}>Sign Up</Link>
          </nav>
          <div className="grow" />
          <MarketingThemeToggle />
          <Link to="/login" className="btn ghost sm mkt-desktop-cta">Login</Link>
          <Link to="/signup" className="btn sm mkt-desktop-cta">Start Free Trial</Link>
          <button
            type="button"
            className="btn ghost sm mkt-mobile-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </header>
      {menuOpen && (
        <div className="glass mkt-mobile-menu">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Link to="/" onClick={() => setMenuOpen(false)} style={{ padding: '7px 14px', fontWeight: 600 }}>Home</Link>
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className="mkt-nav-btn"
                onClick={() => handleSection(sec.id)}
              >
                {sec.label}
              </button>
            ))}
            <div className="row" style={{ marginTop: 6 }}>
              <Link to="/login" className="btn ghost sm" onClick={() => setMenuOpen(false)}>Login</Link>
              <Link to="/signup" className="btn sm" onClick={() => setMenuOpen(false)}>Start Free Trial</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Footer() {
  const goToSection = useSectionScroll();

  return (
    <footer className="mkt-footer">
      <div className="mkt-container row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 24 }}>
        <div style={{ maxWidth: 360 }}>
          <div className="mkt-logo" style={{ marginBottom: 10 }}>
            <span className="mkt-logo-badge"><BrandIcon /></span>
            <span>Edu<span className="mkt-grad-text">noxis</span></span>
          </div>
          <small>
            Unified multi-tenant school management SaaS for institutions, teachers, students, and parents — across desktop web, mobile browsers, and Google Play.
          </small>
        </div>
        <div className="row" style={{ gap: 32, alignItems: 'flex-start' }}>
          <div>
            <b style={{ fontSize: 13 }}>Explore</b>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              {SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => goToSection(sec.id)}
                  style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: 'var(--muted)', cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  <small>{sec.label}</small>
                </button>
              ))}
            </div>
          </div>
          <div>
            <b style={{ fontSize: 13 }}>Platform Access</b>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              <Link to="/login?mode=institution"><small>Institution Login</small></Link>
              <Link to="/login?mode=user"><small>User Login</small></Link>
              <Link to="/signup"><small>Register Institution</small></Link>
            </div>
          </div>
          <div>
            <b style={{ fontSize: 13 }}>Customer Portals</b>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              {PORTAL_URLS.schoolAdmin && <a href={PORTAL_URLS.schoolAdmin} target="_blank" rel="noreferrer"><small>School Admin Console</small></a>}
              {PORTAL_URLS.teacher && <a href={PORTAL_URLS.teacher} target="_blank" rel="noreferrer"><small>Teacher Portal</small></a>}
              {PORTAL_URLS.studentApp && <a href={PORTAL_URLS.studentApp} target="_blank" rel="noreferrer"><small>Student &amp; Parent Portal</small></a>}
              {PORTAL_URLS.superAdmin && <a href={PORTAL_URLS.superAdmin} target="_blank" rel="noreferrer"><small>Super Admin Console</small></a>}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="mkt-auth-wrap">
      <div className="glass-card" style={{ maxWidth: 420 }}>
        <h2>Page Not Found</h2>
        <p className="muted">The requested page does not exist.</p>
        <Link className="btn" to="/">Back to Home</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <div className="mkt-root">
        <div className="mkt-ambient" aria-hidden="true" />
        <Navbar />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Footer />
      </div>
    </ErrorBoundary>
  );
}
