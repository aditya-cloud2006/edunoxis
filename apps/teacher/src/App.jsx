import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  AdminLayout,
  BrandSplash,
  Card,
  ChangePasswordCard,
  DemoBanner,
  ErrorBoundary,
  Field,
  GoogleSignInButton,
  LoadingState,
  PreloginBrandHeader,
  ThemeToggle,
  getSchoolDisplayName,
  getSchoolLabels,
  useBrandDocumentTitle,
  useBrandTheme,
  useSchoolCodeLookup,
} from '@school/ui';
import { PortalAuthProvider, usePortalAuth } from '@school/store';
import TeacherPortal from './TeacherPortal.jsx';

const NAV = [
  { to: '', label: 'Dashboard', icon: '📊' },
  { to: 'attendance', label: 'Mark Attendance', icon: '✅' },
  { to: 'marks', label: 'Exam Marks', icon: '📝' },
  { to: 'homework', label: 'Homework', icon: '📚' },
  { to: 'diary', label: 'Diary Notes', icon: '📓' },
  { to: 'timetable', label: 'Timetable', icon: '🕒' },
  { to: 'leaves', label: 'Leaves', icon: '🗓️' },
];

function TeacherLogin() {
  const { client, authConfig, authError, setAuthenticatedSession } = usePortalAuth();
  const [schoolCode, setSchoolCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState(null);
  const [error, setError] = useState(authError || '');
  const [loading, setLoading] = useState(false);
  const preloginBranding = useSchoolCodeLookup(client, schoolCode);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await client.post(
        '/api/v1/public/auth/login/teacher',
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
        { idToken, portal: 'user', ...(chosenCode ? { schoolCode: chosenCode } : {}) },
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
      <Card style={{ maxWidth: 420, width: '100%', textAlign: 'left', padding: 28 }}>
        <PreloginBrandHeader
          branding={preloginBranding}
          fallbackTitle="Edunoxis Teacher"
          fallbackSub="Faculty Classroom Portal"
        />
        <h2 style={{ margin: '0 0 6px' }}>Faculty Sign In</h2>
        <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>Sign in with your school code and teacher username.</p>

        {pendingGoogle ? (
          <div>
            <p className="muted" style={{ fontSize: 13 }}>Choose institution:</p>
            <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
              {pendingGoogle.schools.map((sc) => (
                <button key={sc.code} type="button" className="btn ghost" onClick={() => handleGoogle(pendingGoogle.idToken, sc.code)}>
                  {sc.name} ({sc.code})
                </button>
              ))}
            </div>
            <button type="button" className="btn ghost sm" onClick={() => setPendingGoogle(null)}>Back</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <Field label="School Code"><input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-1001" required /></Field>
            <Field label="Teacher Username"><input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="t.rekha" autoComplete="username" required /></Field>
            <Field label="Password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></Field>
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

function TeacherGate() {
  const { status, user, school, token, client, setAuthenticatedSession, logout } = usePortalAuth();
  useBrandTheme(status === 'authenticated' ? school?.brandColor : null);
  useBrandDocumentTitle(status === 'authenticated' ? school : null, 'Faculty Portal');

  if (status === 'checking') {
    return <div className="landing"><LoadingState label="Restoring teacher session…" rows={3} /></div>;
  }
  if (status === 'unauthenticated') return <TeacherLogin />;
  if (status === 'password_change_required') {
    return (
      <ChangePasswordCard
        client={client}
        onLogout={logout}
        onChanged={(res) => setAuthenticatedSession({ token: res.token, user: { ...user, mustChangePassword: false }, school }, false)}
      />
    );
  }
  if (user?.role !== 'TEACHER') {
    return (
      <div className="landing">
        <Card style={{ maxWidth: 420 }}>
          <h3>Teacher Account Required</h3>
          <p className="muted">Signed in as {user?.role}, which cannot open the Teacher Portal.</p>
          <button type="button" className="btn" onClick={logout}>Sign Out</button>
        </Card>
      </div>
    );
  }

  return (
    <BrandSplash school={school} portalKey="teacher" token={token}>
      <RoutesForLayout user={user} school={school} logout={logout} />
    </BrandSplash>
  );
}

function RoutesForLayout({ user, school, logout }) {
  const labels = getSchoolLabels(school);
  return (
    <Routes>
      <Route
        path="/*"
        element={
          <AdminLayout
            brand={getSchoolDisplayName(school, 'Edunoxis')}
            sub={`${user.name} · ${labels.unitTeacher}`}
            school={school}
            nav={NAV}
            base=""
            user={user.name?.slice(0, 2).toUpperCase() || 'TR'}
            onLogout={logout}
            backTo=""
          />
        }
      >
        <Route path="*" element={<TeacherPortal />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DemoBanner />
      <PortalAuthProvider portalKey="teacher">
        <TeacherGate />
      </PortalAuthProvider>
    </ErrorBoundary>
  );
}
