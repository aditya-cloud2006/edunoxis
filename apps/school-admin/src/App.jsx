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
import { Attendance, Classes, Dashboard, Fees, Staff, Students } from './SchoolCorePages.jsx';
import { HelpDesk, Homework, Leaves, Library, Notices, Reports, Results, Settings, Transport } from './SchoolOpsPages.jsx';

const STAFF_ROLES = new Set(['PRINCIPAL', 'ACCOUNTANT', 'CLERK', 'LIBRARIAN']);

function navForRole(role) {
  const items = [{ to: '', label: 'Dashboard', icon: '📊' }];
  items.push({ to: 'students', label: 'Students', icon: '🎓' });
  if (role === 'PRINCIPAL') items.push({ to: 'staff', label: 'Staff & Logins', icon: '👥' });
  if (role === 'PRINCIPAL' || role === 'CLERK') {
    items.push({ to: 'classes', label: 'Classes & Timetable', icon: '🏫' });
    items.push({ to: 'attendance', label: 'Attendance', icon: '✅' });
    items.push({ to: 'results', label: 'Exam Results', icon: '📝' });
    items.push({ to: 'homework', label: 'Assignments', icon: '📚' });
    items.push({ to: 'notices', label: 'Notices & Events', icon: '📢' });
    items.push({ to: 'leaves', label: 'Leaves', icon: '🗓️' });
    items.push({ to: 'transport', label: 'Transport', icon: '🚌' });
    items.push({ to: 'helpdesk', label: 'Help Desk', icon: '💬' });
  }
  if (role === 'PRINCIPAL' || role === 'ACCOUNTANT') {
    items.push({ to: 'fees', label: 'Fees & Receipts', icon: '💰' });
  }
  if (role === 'PRINCIPAL' || role === 'LIBRARIAN') {
    items.push({ to: 'library', label: 'Library', icon: '📖' });
  }
  if (role === 'PRINCIPAL' || role === 'ACCOUNTANT' || role === 'CLERK') {
    items.push({ to: 'reports', label: 'Reports', icon: '📈' });
  }
  items.push({ to: 'settings', label: 'Settings', icon: '⚙️' });
  return items;
}

function SchoolLogin() {
  const { client, authConfig, authError, setAuthenticatedSession } = usePortalAuth();
  const [schoolCode, setSchoolCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState(null);
  const [error, setError] = useState(authError || '');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await client.post(
        '/api/v1/public/auth/login/institution',
        { schoolCode: schoolCode.trim().toUpperCase(), username: username.trim(), password },
        { skipAuth: true }
      );
      setAuthenticatedSession(data, remember);
    } catch (err) {
      setError(err?.message || 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async (idToken, chosenCode) => {
    setError('');
    setLoading(true);
    try {
      const data = await client.post(
        '/api/v1/public/auth/google',
        { idToken, portal: 'institution', ...(chosenCode ? { schoolCode: chosenCode } : {}) },
        { skipAuth: true }
      );
      if (data?.requiresSchoolSelection) {
        setPendingGoogle({ idToken, schools: data.schools || [] });
      } else {
        setAuthenticatedSession(data, remember);
      }
    } catch (err) {
      setError(err?.message || 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing">
      <div style={{ position: 'fixed', top: 16, right: 16 }}>
        <ThemeToggle />
      </div>
      <Card style={{ maxWidth: 430, width: '100%', textAlign: 'left', padding: 28 }}>
        <div className="brand" style={{ padding: 0, marginBottom: 14 }}>
          <div><span className="dot" />Edunoxis School Console</div>
          <small>Principal · Accountant · Office · Librarian</small>
        </div>
        <h2 style={{ margin: '0 0 6px' }}>Institution Sign In</h2>
        <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>Enter your school code and staff credentials.</p>

        {pendingGoogle ? (
          <div>
            <p className="muted" style={{ fontSize: 13 }}>Multiple institutions matched this Google email. Choose one:</p>
            <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
              {pendingGoogle.schools.map((sc) => (
                <button key={sc.code} type="button" className="btn ghost" onClick={() => handleGoogle(pendingGoogle.idToken, sc.code)}>
                  {sc.name} ({sc.code}) — {sc.role}
                </button>
              ))}
            </div>
            <button type="button" className="btn ghost sm" onClick={() => setPendingGoogle(null)}>Back</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <Field label="School Code">
              <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-1001" required />
            </Field>
            <Field label="Username">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="principal / accounts / office / library" autoComplete="username" required />
            </Field>
            <Field label="Password">
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </Field>
            <label className="row" style={{ gap: 8, fontSize: 13, marginBottom: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 'auto' }} />
              <span>Keep me signed in</span>
            </label>
            {error && <div className="error-text" style={{ marginBottom: 10 }}>{error}</div>}
            <button type="submit" className="btn" disabled={loading} style={{ width: '100%' }}>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        )}

        {!pendingGoogle && authConfig?.googleEnabled && (
          <div style={{ marginTop: 14 }}>
            <GoogleSignInButton onCredential={(tok) => handleGoogle(tok)} onError={setError} disabled={loading} />
          </div>
        )}
      </Card>
    </div>
  );
}

function SchoolGate() {
  const { status, user, school, client, setAuthenticatedSession, logout } = usePortalAuth();

  if (status === 'checking') {
    return <div className="landing"><LoadingState label="Restoring institution session…" rows={3} /></div>;
  }
  if (status === 'unauthenticated') return <SchoolLogin />;
  if (status === 'password_change_required') {
    return (
      <ChangePasswordCard
        client={client}
        onLogout={logout}
        onChanged={(res) => setAuthenticatedSession({ token: res.token, user: { ...user, mustChangePassword: false }, school }, false)}
      />
    );
  }
  if (!STAFF_ROLES.has(user?.role)) {
    return (
      <div className="landing">
        <Card style={{ maxWidth: 420 }}>
          <h3>Wrong Portal</h3>
          <p className="muted">Account role <strong>{user?.role}</strong> cannot access the Institution Office Console.</p>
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
            brand={school?.name || 'Edunoxis'}
            sub={`${user.role} · ${school?.code || ''}`}
            nav={navForRole(user.role)}
            base=""
            user={user.name?.slice(0, 2).toUpperCase() || 'SC'}
            onLogout={logout}
            backTo=""
          />
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="students" element={<Students />} />
        <Route path="staff" element={<Staff />} />
        <Route path="classes" element={<Classes />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="fees" element={<Fees />} />
        <Route path="results" element={<Results />} />
        <Route path="homework" element={<Homework />} />
        <Route path="notices" element={<Notices />} />
        <Route path="leaves" element={<Leaves />} />
        <Route path="transport" element={<Transport />} />
        <Route path="library" element={<Library />} />
        <Route path="helpdesk" element={<HelpDesk />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DemoBanner />
      <PortalAuthProvider portalKey="school">
        <SchoolGate />
      </PortalAuthProvider>
    </ErrorBoundary>
  );
}
