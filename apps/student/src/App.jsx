import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AdminLayout,
  BrandSplash,
  Card,
  DemoBanner,
  ErrorBoundary,
  Field,
  GoogleSignInButton,
  LoadingState,
  PreloginBrandHeader,
  ThemeToggle,
  getSchoolDisplayName,
  useBrandDocumentTitle,
  useBrandTheme,
  useSchoolCodeLookup,
} from '@school/ui';
import { PortalAuthProvider, usePortalAuth } from '@school/store';
import StudentPortal from './StudentPortal.jsx';

const NAV = [
  { to: '', label: 'Home', icon: '🏠' },
  { to: 'attendance', label: 'Attendance', icon: '✅' },
  { to: 'fees', label: 'Fees & Receipts', icon: '💳' },
  { to: 'homework', label: 'Homework', icon: '📚' },
  { to: 'results', label: 'Results', icon: '📝' },
  { to: 'diary', label: 'Diary', icon: '📓' },
  { to: 'more', label: 'Campus & Support', icon: '🚌' },
];

function StudentLogin() {
  const { client, authConfig, authError, setAuthenticatedSession } = usePortalAuth();
  const [schoolCode, setSchoolCode] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [info, setInfo] = useState('');
  const [error, setError] = useState(authError || '');
  const [loading, setLoading] = useState(false);
  const preloginBranding = useSchoolCodeLookup(client, schoolCode);

  const sendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await client.post(
        '/api/v1/public/auth/otp/send',
        { schoolCode: schoolCode.trim().toUpperCase(), phone: phone.trim() },
        { skipAuth: true }
      );
      setOtpSent(true);
      setInfo(res?.demoOtp ? `OTP sent (Dev demo code: ${res.demoOtp})` : 'If your mobile matches a student record, an OTP has been sent.');
    } catch (err) {
      setError(err?.message || 'Could not send OTP');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await client.post(
        '/api/v1/public/auth/login/student',
        { schoolCode: schoolCode.trim().toUpperCase(), phone: phone.trim(), otp: otp.trim() },
        { skipAuth: true }
      );
      setAuthenticatedSession(res, false);
    } catch (err) {
      setError(err?.message || 'Invalid OTP');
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
        { idToken, portal: 'user', ...(schoolCode.trim() ? { schoolCode: schoolCode.trim().toUpperCase() } : {}) },
        { skipAuth: true }
      );
      setAuthenticatedSession(data, false);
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
          fallbackTitle="Edunoxis Family"
          fallbackSub="Student & Parent Portal"
        />
        <h2 style={{ margin: '0 0 6px' }}>Parent & Student Sign In</h2>
        <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>Verify with your registered guardian mobile number.</p>

        <form onSubmit={otpSent ? verifyOtp : sendOtp}>
          <Field label="School Code"><input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-1001" required /></Field>
          <Field label="Registered Mobile (10 digits)"><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98270..." required /></Field>
          {otpSent && (
            <Field label="Verification OTP"><input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter OTP" required /></Field>
          )}
          {info && <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>{info}</div>}
          {error && <div className="error-text" style={{ marginBottom: 10 }}>{error}</div>}
          <button type="submit" className="btn" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Please wait…' : otpSent ? 'Verify & Enter Portal' : 'Send OTP'}
          </button>
          {otpSent && (
            <button type="button" className="btn ghost sm" style={{ width: '100%', marginTop: 8 }} onClick={() => setOtpSent(false)}>
              Change Number / School Code
            </button>
          )}
        </form>

        {authConfig?.googleEnabled && (
          <div style={{ marginTop: 14 }}>
            <GoogleSignInButton onCredential={handleGoogle} onError={setError} disabled={loading} />
          </div>
        )}
      </Card>
    </div>
  );
}

function ChildSwitcher() {
  const { client, user, school, setAuthenticatedSession, clearQueryCache } = usePortalAuth();
  const { data } = useQuery({
    queryKey: ['student', 'children'],
    queryFn: () => client.get('/api/v1/student/children'),
  });
  const children = data?.children || [];
  if (children.length <= 1) return null;

  const switchChild = async (studentId) => {
    try {
      const res = await client.post('/api/v1/student/children/switch', { studentId });
      setAuthenticatedSession({ token: res.token, user: { ...user, student: res.student }, school: res.school || school }, false);
      clearQueryCache();
    } catch {
      // ignore
    }
  };

  return (
    <div style={{ marginBottom: 12 }}>
      <small className="muted" style={{ display: 'block', marginBottom: 4 }}>Switch Child</small>
      <select
        value={data?.activeStudentId || user?.student?.id || ''}
        onChange={(e) => switchChild(e.target.value)}
        aria-label="Switch active child"
      >
        {children.map((ch) => (
          <option key={ch.id} value={ch.id}>{ch.name} ({ch.cls?.name || ''})</option>
        ))}
      </select>
    </div>
  );
}

function StudentGate() {
  const { status, user, school, token, logout } = usePortalAuth();
  useBrandTheme(status === 'authenticated' ? school?.brandColor : null);
  useBrandDocumentTitle(status === 'authenticated' ? school : null, 'Student & Parent Portal');

  if (status === 'checking') {
    return <div className="landing"><LoadingState label="Restoring family session…" rows={3} /></div>;
  }
  if (status === 'unauthenticated') return <StudentLogin />;
  if (user?.role !== 'STUDENT_PARENT') {
    return (
      <div className="landing">
        <Card style={{ maxWidth: 420 }}>
          <h3>Student / Parent Account Required</h3>
          <p className="muted">This account ({user?.role}) is not a Student/Parent profile.</p>
          <button type="button" className="btn" onClick={logout}>Sign Out</button>
        </Card>
      </div>
    );
  }

  return (
    <BrandSplash school={school} portalKey="student" token={token}>
      <Routes>
        <Route
          path="/*"
          element={
            <AdminLayout
              brand={getSchoolDisplayName(school, 'Edunoxis')}
              sub={user?.student?.name ? `${user.student.name} · ${user.student.cls?.name || ''}` : 'Student & Parent'}
              school={school}
              nav={NAV}
              base=""
              user={user.name?.slice(0, 2).toUpperCase() || 'ST'}
              onLogout={logout}
              backTo=""
              footerAction={<ChildSwitcher />}
            />
          }
        >
          <Route path="*" element={<StudentPortal />} />
        </Route>
      </Routes>
    </BrandSplash>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DemoBanner />
      <PortalAuthProvider portalKey="student">
        <StudentGate />
      </PortalAuthProvider>
    </ErrorBoundary>
  );
}
