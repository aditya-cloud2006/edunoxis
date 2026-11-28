import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AdminLayout,
  Card,
  ChangePasswordCard,
  DemoBanner,
  ErrorBoundary,
  Field,
  GoogleSignInButton,
  LoadingState,
  ThemeToggle,
} from '@school/ui';
import { PortalAuthProvider, usePortalAuth } from '@school/store';
import {
  SuperAuditLogs,
  SuperDashboard,
  SuperLeads,
  SuperPayments,
  SuperPlans,
  SuperSchools,
} from './SuperPages.jsx';

const NAV = [
  { to: '', label: 'Dashboard', icon: '📊' },
  { to: 'schools', label: 'Institutions', icon: '🏫' },
  { to: 'plans', label: 'Plans', icon: '📦' },
  { to: 'payments', label: 'Billing', icon: '💳' },
  { to: 'leads', label: 'Demo Leads', icon: '📩' },
  { to: 'audit', label: 'Audit Logs', icon: '🛡️' },
];

function SuperLogin() {
  const { client, authConfig, authError, setAuthenticatedSession } = usePortalAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState(authError || '');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await client.post(
        '/api/v1/public/auth/login/super',
        { username: username.trim(), password },
        { skipAuth: true }
      );
      setAuthenticatedSession(data, remember);
    } catch (err) {
      if (err?.code === 'IP_NOT_ALLOWED') {
        setError('Super Admin access is restricted to allowlisted IPs. Connect from the allowed network.');
      } else {
        setError(err?.message || 'Sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async (idToken) => {
    setError('');
    setLoading(true);
    try {
      const data = await client.post(
        '/api/v1/public/auth/google',
        { idToken, portal: 'super' },
        { skipAuth: true }
      );
      setAuthenticatedSession(data, remember);
    } catch (err) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing">
      <div style={{ position: 'fixed', top: 16, right: 16 }}>
        <ThemeToggle />
      </div>
      <Card style={{ maxWidth: 420, width: '100%', textAlign: 'left', padding: 28 }}>
        <div className="brand" style={{ padding: 0, marginBottom: 14 }}>
          <div><span className="dot" />Edunoxis Platform</div>
          <small>Super Admin Control Plane</small>
        </div>
        <h2 style={{ margin: '0 0 6px' }}>Platform Sign In</h2>
        <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>
          Authorized platform operators only.
        </p>
        <form onSubmit={submit}>
          <Field label="Operator Username or Email">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="owner@edunoxis.in"
              autoComplete="username"
              required
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          <label className="row" style={{ gap: 8, fontSize: 13, marginBottom: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 'auto' }} />
            <span>Keep signed in on this browser</span>
          </label>
          {error && <div className="error-text" style={{ marginBottom: 10 }}>{error}</div>}
          <button type="submit" className="btn" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Signing in…' : 'Sign In to Platform'}
          </button>
        </form>
        {authConfig?.googleEnabled && (
          <div style={{ marginTop: 14 }}>
            <GoogleSignInButton onCredential={handleGoogle} onError={(msg) => setError(msg)} disabled={loading} />
          </div>
        )}
      </Card>
    </div>
  );
}

function SuperPortalGate() {
  const { status, user, client, setAuthenticatedSession, logout } = usePortalAuth();

  if (status === 'checking') {
    return (
      <div className="landing">
        <LoadingState label="Verifying operator session…" rows={3} />
      </div>
    );
  }
  if (status === 'unauthenticated') return <SuperLogin />;
  if (status === 'password_change_required') {
    return (
      <ChangePasswordCard
        client={client}
        onLogout={logout}
        onChanged={(res) => setAuthenticatedSession({ token: res.token, user: { ...user, mustChangePassword: false } }, false)}
      />
    );
  }
  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="landing">
        <Card style={{ maxWidth: 420 }}>
          <h3>Super Admin Access Required</h3>
          <p className="muted">This account ({user?.role}) is not a platform operator.</p>
          <button type="button" className="btn" onClick={logout}>Sign Out</button>
        </Card>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        element={
          <AdminLayout
            brand="Edunoxis"
            sub="Super Admin"
            nav={NAV}
            base=""
            user={user?.name?.slice(0, 2).toUpperCase() || 'SA'}
            onLogout={logout}
            backTo=""
          />
        }
      >
        <Route index element={<SuperDashboard />} />
        <Route path="schools" element={<SuperSchools />} />
        <Route path="plans" element={<SuperPlans />} />
        <Route path="payments" element={<SuperPayments />} />
        <Route path="leads" element={<SuperLeads />} />
        <Route path="audit" element={<SuperAuditLogs />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DemoBanner />
      <PortalAuthProvider portalKey="super">
        <SuperPortalGate />
      </PortalAuthProvider>
    </ErrorBoundary>
  );
}
