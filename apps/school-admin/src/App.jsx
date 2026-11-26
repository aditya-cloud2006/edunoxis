import { useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { schoolInfo } from '@school/shared';
import { ErpProvider, useErp } from '@school/store';
import { AdminLayout, Card, ConfirmModal, ErrorBoundary, Field, GoogleSignInButton, ThemeToggle, consumeSsoLaunchHash, postApiJson, useToast } from '@school/ui';
import { Attendance, Fees, Results, SchoolDashboard, Students, Timetable } from './SchoolCorePages.jsx';
import {
  Allocation, Assignments, Classes, Events, Leaves, Library, Messages, Notices, Reports, StaffPage, Transport,
} from './SchoolOpsPages.jsx';

const AUTH_KEY = 'school_admin_user_id';

const schoolNav = [
  { to: '', label: 'Dashboard', icon: '▣' },
  { to: 'students', label: 'Students', icon: '☺' },
  { to: 'classes', label: 'Classes', icon: '▤' },
  { to: 'allocation', label: 'Subject & Teacher', icon: '⇄' },
  { to: 'staff', label: 'Staff & Logins', icon: '✚' },
  { to: 'attendance', label: 'Attendance', icon: '✔' },
  { to: 'fees', label: 'Fees', icon: '₹' },
  { to: 'results', label: 'Exams & Results', icon: '✎' },
  { to: 'timetable', label: 'Timetable', icon: '▦' },
  { to: 'assignments', label: 'Assignments', icon: '☰' },
  { to: 'notices', label: 'Notices', icon: '✉' },
  { to: 'events', label: 'Events', icon: '◷' },
  { to: 'leaves', label: 'Leaves', icon: '⌂' },
  { to: 'transport', label: 'Transport', icon: '▶' },
  { to: 'library', label: 'Library', icon: '❏' },
  { to: 'messages', label: 'Help Desk', icon: '?' },
  { to: 'reports', label: 'Reports', icon: '▨' },
];

function SchoolLogin({ onLogin }) {
  const { staff } = useErp();
  const officeStaff = staff.filter((s) => s.role !== 'Teacher');
  const [selectedId, setSelectedId] = useState(officeStaff[0]?.id || 13);
  const initial = officeStaff.find((s) => s.id === selectedId) || officeStaff[0];
  const [username, setUsername] = useState(initial?.username || 'principal');
  const [password, setPassword] = useState(initial?.password || 'admin@123');
  const [err, setErr] = useState('');

  const [schoolCode, setSchoolCode] = useState('SVM-01');
  const [busy, setBusy] = useState(false);

  const pickDemo = (id) => {
    setSelectedId(Number(id));
    const found = officeStaff.find((s) => s.id === Number(id));
    if (found) {
      setUsername(found.username);
      setPassword(found.password);
      setErr('');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/login/institution', {
        schoolCode: schoolCode.trim() || 'SVM-01',
        username: username.trim(),
        password,
      });
      try { if (data.token) localStorage.setItem('school_erp_token', data.token); } catch {}
      const match = officeStaff.find((s) => s.username.toLowerCase() === username.trim().toLowerCase()) || officeStaff[0];
      setBusy(false);
      onLogin(match.id);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    const match = officeStaff.find(
      (s) => s.username.toLowerCase() === username.trim().toLowerCase() && s.password === password
    );
    if (!match) {
      setErr('Invalid Login ID or Password');
      return;
    }
    onLogin(match.id);
  };

  const handleGoogleSignIn = async (idToken) => {
    setErr('');
    setBusy(true);
    try {
      const data = await postApiJson('/public/auth/google', {
        idToken,
        schoolCode: schoolCode.trim() || undefined,
        portal: 'institution',
      });
      try { if (data.token) localStorage.setItem('school_erp_token', data.token); } catch {}
      onLogin(officeStaff[0]?.id || 13);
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
        <form onSubmit={submit} style={{ width: 'min(370px, 82vw)', textAlign: 'left' }}>
          <h2 style={{ marginBottom: 4 }}>
            School Admin <span style={{ color: 'var(--red)' }}>Console</span>
          </h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {schoolInfo.name} · Sign in with credentials or Google Workspace.
          </p>
          <Field label="School Code">
            <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-01" />
          </Field>
          <Field label="Quick Demo Staff">
            <select value={selectedId} onChange={(e) => pickDemo(e.target.value)}>
              {officeStaff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
            </select>
          </Field>
          <Field label="Login ID">
            <input required value={username} onChange={(e) => { setUsername(e.target.value); setErr(''); }} />
          </Field>
          <Field label="Password" error={err}>
            <input required type="password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />
          </Field>
          <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Signing in...' : 'Sign In to School Admin'}
          </button>

          <GoogleSignInButton
            text="signin_with"
            label="Sign in with Google"
            disabled={busy}
            onCredential={handleGoogleSignIn}
            onError={(msg) => setErr(msg)}
          />
        </form>
      </Card>
    </div>
  );
}

function SchoolShell() {
  const { staff, actions } = useErp();
  const officeStaff = staff.filter((s) => s.role !== 'Teacher');
  const [userId, setUserId] = useState(() => {
    const sso = consumeSsoLaunchHash('school_erp_token');
    if (sso?.user) {
      const match =
        officeStaff.find(
          (s) =>
            (sso.user.username && s.username.toLowerCase() === sso.user.username.toLowerCase()) ||
            s.role.toUpperCase() === String(sso.user.role || '').toUpperCase()
        ) || officeStaff[0];
      if (match) {
        try { localStorage.setItem(AUTH_KEY, String(match.id)); } catch {}
        return match.id;
      }
    }
    try { return Number(localStorage.getItem(AUTH_KEY)) || 0; } catch { return 0; }
  });
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useToast();

  const currentUser = staff.find((s) => s.id === userId && s.role !== 'Teacher');

  const login = (id) => {
    try { localStorage.setItem(AUTH_KEY, String(id)); } catch {}
    setUserId(Number(id));
  };
  const logout = () => {
    try { localStorage.removeItem(AUTH_KEY); } catch {}
    setUserId(0);
  };

  if (!currentUser) return <SchoolLogin onLogin={login} />;

  const initials = currentUser.name.split(' ').map((w) => w[0]).join('').slice(0, 2);

  return (
    <>
      <AdminLayout
        brand={schoolInfo.name}
        sub={`${currentUser.name} · ${currentUser.role}`}
        nav={schoolNav}
        base=""
        user={initials}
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
          title="Reset School Data"
          message="Restore all students, staff, classes, attendance, fees, results, and operations data to the initial demo state?"
          confirmLabel="Reset"
          onConfirm={() => {
            actions.resetDemoData();
            setConfirmReset(false);
            setToast('School Admin demo data restored');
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
        <p className="muted">The requested route does not exist in the School Admin Console.</p>
        <Link className="btn" to="/">Return to Dashboard</Link>
      </Card>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <Routes>
          <Route path="/" element={<SchoolShell />}>
            <Route index element={<SchoolDashboard />} />
            <Route path="students" element={<Students />} />
            <Route path="classes" element={<Classes />} />
            <Route path="allocation" element={<Allocation />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="fees" element={<Fees />} />
            <Route path="results" element={<Results />} />
            <Route path="timetable" element={<Timetable />} />
            <Route path="assignments" element={<Assignments />} />
            <Route path="notices" element={<Notices />} />
            <Route path="events" element={<Events />} />
            <Route path="leaves" element={<Leaves />} />
            <Route path="transport" element={<Transport />} />
            <Route path="library" element={<Library />} />
            <Route path="messages" element={<Messages />} />
            <Route path="reports" element={<Reports />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ErpProvider>
    </ErrorBoundary>
  );
}
