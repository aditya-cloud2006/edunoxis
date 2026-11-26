import { useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { AdminLayout, Card, ConfirmModal, ErrorBoundary, Field, GoogleSignInButton, ThemeToggle, postApiJson, useToast } from '@school/ui';
import { SuperProvider, useSuper } from './SuperStore.jsx';
import { Payments, Plans, Schools, SuperDashboard } from './SuperPages.jsx';

const AUTH_KEY = 'super_admin_authed';

const superNav = [
  { to: '', label: 'Dashboard', icon: '▣' },
  { to: 'schools', label: 'Schools', icon: '⌂' },
  { to: 'plans', label: 'Plans', icon: '★' },
  { to: 'payments', label: 'Payments', icon: '₹' },
];

function SuperLogin({ onLogin }) {
  const [email, setEmail] = useState('superadmin@schoolerp.io');
  const [password, setPassword] = useState('super@123');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/login/super', {
        username: email.trim(),
        password,
      });
      try { if (data.token) localStorage.setItem('school_erp_super_token', data.token); } catch {}
      setBusy(false);
      onLogin();
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    if (email.trim().toLowerCase() !== 'superadmin@schoolerp.io' || password !== 'super@123') {
      setErr('Invalid credentials. Demo: superadmin@schoolerp.io / super@123');
      return;
    }
    onLogin();
  };

  const handleGoogleSignIn = async (idToken) => {
    setErr('');
    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/google', { idToken, portal: 'super' });
      try { if (data.token) localStorage.setItem('school_erp_super_token', data.token); } catch {}
      onLogin();
    } catch (apiErr) {
      setErr(apiErr.status ? apiErr.message : 'Unable to reach backend API for Google verification');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="landing">
      <div style={{ alignSelf: 'flex-end' }}><ThemeToggle /></div>
      <Card>
        <form onSubmit={submit} style={{ width: 'min(360px, 80vw)', textAlign: 'left' }}>
          <h2 style={{ marginBottom: 4 }}>
            Super Admin <span style={{ color: 'var(--red)' }}>Console</span>
          </h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Isolated SaaS control plane. Sign in to manage schools, plans, and billing.
          </p>
          <Field label="Admin Email">
            <input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} />
          </Field>
          <Field label="Password" error={err}>
            <input type="password" required value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />
          </Field>
          <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Signing in...' : 'Sign In to Control Plane'}
          </button>

          <GoogleSignInButton
            text="signin_with"
            label="Sign in with Google (Owner)"
            disabled={busy}
            onCredential={handleGoogleSignIn}
            onError={(msg) => setErr(msg)}
          />
        </form>
      </Card>
    </div>
  );
}

function SuperShell() {
  const { actions } = useSuper();
  const [authed, setAuthed] = useState(() => {
    try { return localStorage.getItem(AUTH_KEY) === '1'; } catch { return false; }
  });
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useToast();

  const login = () => {
    try { localStorage.setItem(AUTH_KEY, '1'); } catch {}
    setAuthed(true);
  };
  const logout = () => {
    try { localStorage.removeItem(AUTH_KEY); } catch {}
    setAuthed(false);
  };

  if (!authed) return <SuperLogin onLogin={login} />;

  return (
    <>
      <AdminLayout
        brand="Edunoxis"
        sub="Super Admin Console"
        nav={superNav}
        base=""
        user="SA"
        backTo={null}
        onLogout={logout}
        footerAction={
          <button type="button" className="btn ghost sm" onClick={() => setConfirmReset(true)}>
            ↺ Reset Demo Data
          </button>
        }
      />
      {confirmReset && (
        <ConfirmModal
          title="Reset Super Admin Data"
          message="Restore all schools, plans, and subscription invoices back to initial demo data?"
          confirmLabel="Reset"
          onConfirm={() => {
            actions.resetDemoData();
            setConfirmReset(false);
            setToast('Super Admin demo data restored');
          }}
          onClose={() => setConfirmReset(false)}
        />
      )}
      {toast}
    </>
  );
}

function NotFound() {
  return (
    <div className="landing">
      <Card style={{ maxWidth: 420, textAlign: 'left' }}>
        <h2>Page Not Found</h2>
        <p className="muted">The requested route does not exist in the Super Admin Console.</p>
        <Link className="btn" to="/">Return to Dashboard</Link>
      </Card>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SuperProvider>
        <Routes>
          <Route path="/" element={<SuperShell />}>
            <Route index element={<SuperDashboard />} />
            <Route path="schools" element={<Schools />} />
            <Route path="plans" element={<Plans />} />
            <Route path="payments" element={<Payments />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </SuperProvider>
    </ErrorBoundary>
  );
}
