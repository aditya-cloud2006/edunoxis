import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Field,
  GoogleSignInButton,
  PreloginBrandHeader,
  SchoolLogoAvatar,
  buildSsoLaunchUrl,
  createPortalClient,
  getSchoolDisplayName,
  useSchoolCodeLookup,
  useToast,
} from '@school/ui';
import { PORTAL_URLS } from '../config.js';

const publicClient = createPortalClient({ tokenKey: 'edunoxis_mkt_anon' });

function mapRoleToPortal(role, landingPortal) {
  const slug = landingPortal || (
    role === 'SUPER_ADMIN'
      ? 'super-admin'
      : role === 'TEACHER'
      ? 'teacher'
      : role === 'STUDENT_PARENT'
      ? 'student'
      : 'school-admin'
  );
  if (slug === 'super-admin') return { url: PORTAL_URLS.superAdmin || '/', label: 'Super Admin Console' };
  if (slug === 'school-admin') return { url: PORTAL_URLS.schoolAdmin, label: 'Workspace Console' };
  if (slug === 'teacher') return { url: PORTAL_URLS.teacher, label: 'Faculty Portal' };
  return { url: PORTAL_URLS.studentApp, label: 'Student & Parent Portal' };
}

export function LoginPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'institution' ? 'institution' : 'user';
  const [mode, setMode] = useState(initialMode);

  const [schoolCode, setSchoolCode] = useState('');
  const [userType, setUserType] = useState('teacher');
  const [teacherId, setTeacherId] = useState('');
  const [teacherPw, setTeacherPw] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpHint, setOtpHint] = useState('');

  const [instUser, setInstUser] = useState('');
  const [instPw, setInstPw] = useState('');

  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [schoolChoices, setSchoolChoices] = useState(null);
  const [pendingGoogleToken, setPendingGoogleToken] = useState('');
  const [redirecting, setRedirecting] = useState(null);
  const preloginBranding = useSchoolCodeLookup(publicClient, schoolCode);

  useEffect(() => {
    if (!redirecting?.portalUrl || typeof window === 'undefined') return undefined;
    const t = setTimeout(() => {
      window.location.assign(redirecting.portalUrl);
    }, 120);
    return () => clearTimeout(t);
  }, [redirecting]);

  const saveSessionFromApi = (data, kindLabel) => {
    const portal = mapRoleToPortal(data.user?.role, data.landing?.portal);
    const displayName = getSchoolDisplayName(data.school, portal.label);
    const portalUrl = buildSsoLaunchUrl(portal.url, {
      token: data.token || null,
      user: data.user,
      school: data.school,
      student: data.student || null,
    });

    setRedirecting({
      kind: kindLabel || data.user?.role,
      school: data.school || null,
      displayName,
      portalUrl,
      portalLabel: portal.label,
    });
  };

  const sendOtp = async () => {
    setErr('');
    setOtpHint('');
    if (!schoolCode.trim()) return setErr('Enter your School Code');
    if (studentPhone.trim().length < 10) return setErr('Enter a valid 10-digit registered mobile number');
    setBusy(true);
    try {
      const data = await publicClient.post(
        '/api/v1/public/auth/otp/send',
        { schoolCode: schoolCode.trim().toUpperCase(), phone: studentPhone.trim() },
        { skipAuth: true }
      );
      if (data?.demoOtp) {
        setOtp(data.demoOtp);
        setOtpHint(`OTP sent (dev demo code: ${data.demoOtp})`);
      } else {
        setOtpHint('If this number matches a student record, an OTP has been sent.');
      }
    } catch (e) {
      setErr(e?.message || 'Could not send OTP right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleUserLogin = async (e) => {
    e.preventDefault();
    setErr('');
    if (!schoolCode.trim()) return setErr('School Code is required');
    setBusy(true);
    try {
      if (userType === 'teacher') {
        const data = await publicClient.post(
          '/api/v1/public/auth/login/teacher',
          { schoolCode: schoolCode.trim().toUpperCase(), username: teacherId.trim(), password: teacherPw },
          { skipAuth: true }
        );
        saveSessionFromApi(data, 'User · Teacher');
        return;
      }
      const data = await publicClient.post(
        '/api/v1/public/auth/login/student',
        { schoolCode: schoolCode.trim().toUpperCase(), phone: studentPhone.trim(), otp: otp.trim() },
        { skipAuth: true }
      );
      saveSessionFromApi(data, 'User · Student & Parent');
    } catch (apiErr) {
      setErr(apiErr?.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleInstitutionLogin = async (e) => {
    e.preventDefault();
    setErr('');
    if (!schoolCode.trim()) return setErr('School Code is required');
    setBusy(true);
    try {
      const data = await publicClient.post(
        '/api/v1/public/auth/login/institution',
        { schoolCode: schoolCode.trim().toUpperCase(), username: instUser.trim(), password: instPw },
        { skipAuth: true }
      );
      saveSessionFromApi(data, `Institution · ${data.user?.role}`);
    } catch (apiErr) {
      setErr(apiErr?.message || 'Invalid Institution credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleCredential = async (idToken, chosenSchoolCode) => {
    setErr('');
    setBusy(true);
    try {
      const data = await publicClient.post(
        '/api/v1/public/auth/google',
        {
          idToken,
          portal: mode,
          ...(chosenSchoolCode ? { schoolCode: chosenSchoolCode } : schoolCode.trim() ? { schoolCode: schoolCode.trim().toUpperCase() } : {}),
        },
        { skipAuth: true }
      );
      if (data?.requiresSchoolSelection && Array.isArray(data.schools)) {
        setPendingGoogleToken(idToken);
        setSchoolChoices(data.schools);
        return;
      }
      setSchoolChoices(null);
      setPendingGoogleToken('');
      saveSessionFromApi(data, `Google · ${data.user?.role}`);
    } catch (apiErr) {
      setErr(apiErr?.message || 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  if (redirecting) {
    return (
      <div className="mkt-auth-wrap">
        <div className="glass-card mkt-auth-box" style={{ textAlign: 'center', padding: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
            <SchoolLogoAvatar school={redirecting.school} size={56} />
          </div>
          <h2 style={{ margin: '0 0 6px' }}>Signing you in to {redirecting.displayName}...</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
            Redirecting directly to {redirecting.portalLabel}
          </p>
          <a className="btn" href={redirecting.portalUrl}>
            Continue to {redirecting.displayName} →
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mkt-auth-wrap">
      <div className="glass-card mkt-auth-box">
        <PreloginBrandHeader
          branding={preloginBranding}
          fallbackTitle="Sign In to Edunoxis"
          fallbackSub="Sign in with your school code and credentials, OTP, or Google account."
        />

        <div className="mkt-seg" role="tablist" aria-label="Login type">
          <button type="button" className={mode === 'user' ? 'active' : ''} onClick={() => { setMode('user'); setErr(''); setSchoolChoices(null); }}>
            Login as User
          </button>
          <button type="button" className={mode === 'institution' ? 'active' : ''} onClick={() => { setMode('institution'); setErr(''); setSchoolChoices(null); }}>
            Login as Institution
          </button>
        </div>

        {schoolChoices ? (
          <div>
            <p className="muted" style={{ marginTop: 4 }}>Select your school workspace for this Google account:</p>
            <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
              {schoolChoices.map((s) => (
                <button key={s.code} type="button" className="btn ghost" disabled={busy} onClick={() => handleGoogleCredential(pendingGoogleToken, s.code)} style={{ justifyContent: 'space-between' }}>
                  <span>{s.name}</span>
                  <small className="muted">{s.code}</small>
                </button>
              ))}
            </div>
            <button type="button" className="btn ghost sm" onClick={() => setSchoolChoices(null)}>Cancel</button>
          </div>
        ) : mode === 'user' ? (
          <form onSubmit={handleUserLogin}>
            <Field label="School Code">
              <input required value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="e.g. SVM-1001" />
            </Field>
            <Field label="Account Role">
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className={`btn sm ${userType === 'teacher' ? '' : 'ghost'}`} onClick={() => { setUserType('teacher'); setErr(''); setOtpHint(''); }}>
                  Teacher
                </button>
                <button type="button" className={`btn sm ${userType === 'student' ? '' : 'ghost'}`} onClick={() => { setUserType('student'); setErr(''); setOtpHint(''); }}>
                  Student / Parent
                </button>
              </div>
            </Field>

            {userType === 'teacher' ? (
              <>
                <Field label="Teacher Username">
                  <input required value={teacherId} onChange={(e) => { setTeacherId(e.target.value); setErr(''); }} placeholder="e.g. t.rekha" autoComplete="username" />
                </Field>
                <Field label="Password" error={err}>
                  <input required type="password" value={teacherPw} onChange={(e) => { setTeacherPw(e.target.value); setErr(''); }} autoComplete="current-password" />
                </Field>
              </>
            ) : (
              <>
                <Field label="Registered Mobile Number">
                  <div className="row" style={{ gap: 8 }}>
                    <input className="grow" required value={studentPhone} onChange={(e) => { setStudentPhone(e.target.value); setErr(''); setOtpHint(''); }} placeholder="10-digit mobile" />
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={sendOtp}>
                      Send OTP
                    </button>
                  </div>
                </Field>
                <Field label="OTP Verification Code" error={err} hint={otpHint || undefined}>
                  <input required value={otp} onChange={(e) => { setOtp(e.target.value); setErr(''); }} placeholder="Enter OTP" />
                </Field>
              </>
            )}

            <button type="submit" className="btn" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
              {busy ? 'Signing in...' : `Sign In as ${userType === 'teacher' ? 'Teacher' : 'Student / Parent'}`}
            </button>

            <GoogleSignInButton text="signin_with" label="Sign in with Google" disabled={busy} onCredential={(tok) => handleGoogleCredential(tok)} onError={setErr} />
          </form>
        ) : (
          <form onSubmit={handleInstitutionLogin}>
            <Field label="School Code">
              <input required value={schoolCode} onChange={(e) => { setSchoolCode(e.target.value); setErr(''); }} placeholder="e.g. SVM-1001" />
            </Field>
            <Field label="Institution Username">
              <input required value={instUser} onChange={(e) => { setInstUser(e.target.value); setErr(''); }} placeholder="principal / accounts / office / library" autoComplete="username" />
            </Field>
            <Field label="Password" error={err}>
              <input required type="password" value={instPw} onChange={(e) => { setInstPw(e.target.value); setErr(''); }} autoComplete="current-password" />
            </Field>
            <button type="submit" className="btn" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
              {busy ? 'Signing in...' : 'Sign In as Institution'}
            </button>

            <GoogleSignInButton text="signin_with" label="Sign in with Google (Institution)" disabled={busy} onCredential={(tok) => handleGoogleCredential(tok)} onError={setErr} />
          </form>
        )}

        <p className="muted" style={{ textAlign: 'center', marginBottom: 0, marginTop: 18, fontSize: 13 }}>
          New school or user? <Link to="/signup" style={{ color: 'var(--red)', fontWeight: 700 }}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}

const FALLBACK_PLANS = [
  { id: 'starter', name: 'Starter', studentLimit: 300 },
  { id: 'standard', name: 'Standard', studentLimit: 1000 },
  { id: 'enterprise', name: 'Enterprise', studentLimit: 5000 },
];

export function SignupPage() {
  const [params] = useSearchParams();
  const initialPlan = params.get('plan') || 'Standard';
  const [mode, setMode] = useState('institution');
  const [toast, setToast] = useToast();
  const [busy, setBusy] = useState(false);
  const [signupEnabled, setSignupEnabled] = useState(true);
  const [plans, setPlans] = useState(FALLBACK_PLANS);

  const [instForm, setInstForm] = useState({
    schoolName: '',
    city: '',
    adminName: '',
    email: '',
    phone: '',
    password: '',
    plan: FALLBACK_PLANS.some((p) => p.name === initialPlan) ? initialPlan : 'Standard',
  });
  const [instErr, setInstErr] = useState('');
  const [createdInst, setCreatedInst] = useState(null);

  const [userForm, setUserForm] = useState({
    schoolCode: '',
    role: 'Parent / Student',
    code: '',
    phone: '',
    email: '',
  });
  const [activatedUser, setActivatedUser] = useState(null);
  const [actErr, setActErr] = useState('');

  useEffect(() => {
    let active = true;
    publicClient
      .get('/api/v1/public/auth/config', { skipAuth: true })
      .then((cfg) => {
        if (active && typeof cfg?.signupEnabled === 'boolean') setSignupEnabled(cfg.signupEnabled);
      })
      .catch(() => {});
    publicClient
      .get('/api/v1/public/plans', { skipAuth: true })
      .then((res) => {
        if (active && Array.isArray(res?.plans) && res.plans.length) setPlans(res.plans);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const registerInstitution = async (e) => {
    e.preventDefault();
    setInstErr('');
    if (!instForm.schoolName.trim() || !instForm.adminName.trim() || !instForm.email.trim()) {
      return setInstErr('Please complete all required school fields.');
    }
    const pw = instForm.password;
    if (pw.length < 10 || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) {
      return setInstErr('Password must be 10+ chars with uppercase, lowercase, and a number.');
    }
    setBusy(true);
    try {
      const data = await publicClient.post(
        '/api/v1/public/auth/signup-institution',
        {
          schoolName: instForm.schoolName.trim(),
          city: instForm.city.trim(),
          adminName: instForm.adminName.trim(),
          email: instForm.email.trim(),
          phone: instForm.phone.trim(),
          password: pw,
          planName: instForm.plan,
        },
        { skipAuth: true }
      );
      const launchUrl = buildSsoLaunchUrl(PORTAL_URLS.schoolAdmin, {
        token: data.token,
        user: { ...data.user, username: data.user?.username || 'principal' },
        school: data.school,
      });
      setInstForm((prev) => ({ ...prev, password: '' }));
      setCreatedInst({
        schoolName: data.school.name,
        plan: instForm.plan,
        schoolCode: data.school.code,
        adminUsername: data.user?.username || 'principal',
        launchUrl,
      });
      setToast('Institution trial workspace provisioned!');
    } catch (apiErr) {
      setInstErr(apiErr?.message || 'Could not register institution.');
    } finally {
      setBusy(false);
    }
  };

  const registerInstitutionWithGoogle = async (idToken) => {
    setInstErr('');
    if (!instForm.schoolName.trim() || !instForm.city.trim() || !instForm.phone.trim()) {
      return setInstErr('Enter School Name, City, and Phone first, then click Register Institution with Google.');
    }
    setBusy(true);
    try {
      const data = await publicClient.post(
        '/api/v1/public/auth/google/signup-institution',
        {
          idToken,
          schoolName: instForm.schoolName.trim(),
          city: instForm.city.trim(),
          phone: instForm.phone.trim(),
          planName: instForm.plan,
        },
        { skipAuth: true }
      );
      setCreatedInst({
        schoolName: data.school.name,
        plan: instForm.plan,
        schoolCode: data.school.code,
        adminUsername: `${data.user.name} (Google Linked)`,
        launchUrl: buildSsoLaunchUrl(PORTAL_URLS.schoolAdmin, {
          token: data.token,
          user: { ...data.user, username: 'principal' },
          school: data.school,
        }),
      });
      setToast('Institution registered & linked to Google!');
    } catch (err) {
      setInstErr(err?.message || 'Google registration failed');
    } finally {
      setBusy(false);
    }
  };

  const activateUser = async (e) => {
    e.preventDefault();
    setActErr('');
    if (!userForm.schoolCode.trim() || !userForm.code.trim() || !userForm.phone.trim()) {
      return setActErr('Please enter School Code, ID/Admission No., and mobile number.');
    }
    setBusy(true);
    try {
      const data = await publicClient.post(
        '/api/v1/public/auth/activate-user',
        {
          schoolCode: userForm.schoolCode.trim().toUpperCase(),
          role: userForm.role === 'Teacher / Faculty' ? 'teacher' : 'student',
          code: userForm.code.trim(),
          phone: userForm.phone.trim(),
          ...(userForm.email.trim() ? { email: userForm.email.trim() } : {}),
        },
        { skipAuth: true }
      );
      setActivatedUser({
        role: data.role === 'TEACHER' ? 'Teacher / Faculty' : 'Parent / Student',
        name: data.name,
        code: userForm.code.trim().toUpperCase(),
        phone: userForm.phone.trim(),
        schoolName: data.school?.name || userForm.schoolCode,
      });
      setToast('Account verified & activated!');
    } catch (apiErr) {
      setActErr(apiErr?.message || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mkt-auth-wrap">
      <div className="glass-card mkt-auth-box">
        <h2 style={{ marginBottom: 4 }}>Get Started with Edunoxis</h2>
        <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
          Onboard a new institution or activate an existing user account.
        </p>

        <div className="mkt-seg" role="tablist" aria-label="Signup type">
          <button type="button" className={mode === 'institution' ? 'active' : ''} onClick={() => { setMode('institution'); setCreatedInst(null); setInstErr(''); }}>
            Register Institution
          </button>
          <button type="button" className={mode === 'user' ? 'active' : ''} onClick={() => { setMode('user'); setActivatedUser(null); setActErr(''); }}>
            Activate User Account
          </button>
        </div>

        {mode === 'institution' ? (
          !signupEnabled ? (
            <div>
              <span className="badge">Invite / Sales Only</span>
              <p className="muted" style={{ marginTop: 12 }}>
                Self-service trial registration is currently disabled. Please contact our onboarding team or request a live walkthrough.
              </p>
              <Link className="btn" to="/#about">Request Onboarding →</Link>
            </div>
          ) : createdInst ? (
            <div>
              <span className="badge ok">30-Day Trial Workspace Active</span>
              <h3 style={{ marginTop: 12 }}>{createdInst.schoolName}</h3>
              <p className="muted" style={{ marginTop: 4 }}>
                Your institution workspace has been provisioned on the {createdInst.plan} tier.
              </p>
              <div className="list-item"><small className="grow">School Code</small><b>{createdInst.schoolCode}</b></div>
              <div className="list-item"><small className="grow">Admin Username</small><b>{createdInst.adminUsername}</b></div>
              <div className="row" style={{ marginTop: 16 }}>
                <a className="btn" href={createdInst.launchUrl || PORTAL_URLS.schoolAdmin} target="_blank" rel="noreferrer">
                  Launch School Admin Console →
                </a>
                <Link className="btn ghost" to="/login?mode=institution">Go to Login</Link>
              </div>
            </div>
          ) : (
            <form onSubmit={registerInstitution}>
              <Field label="School / Institution Name">
                <input required value={instForm.schoolName} onChange={(e) => setInstForm({ ...instForm, schoolName: e.target.value })} placeholder="e.g. Horizon Public School" />
              </Field>
              <Field label="City">
                <input required value={instForm.city} onChange={(e) => setInstForm({ ...instForm, city: e.target.value })} placeholder="e.g. Bhopal" />
              </Field>
              <Field label="Principal / Admin Full Name">
                <input required value={instForm.adminName} onChange={(e) => setInstForm({ ...instForm, adminName: e.target.value })} placeholder="e.g. Dr. Ananya Verma" />
              </Field>
              <div className="row">
                <div className="grow">
                  <Field label="Official Email">
                    <input required type="email" value={instForm.email} onChange={(e) => setInstForm({ ...instForm, email: e.target.value })} placeholder="admin@school.edu" />
                  </Field>
                </div>
                <div className="grow">
                  <Field label="Phone">
                    <input required value={instForm.phone} onChange={(e) => setInstForm({ ...instForm, phone: e.target.value })} placeholder="10-digit phone" />
                  </Field>
                </div>
              </div>
              <Field label="Admin Password" hint="Min 10 characters with uppercase, lowercase, and a number">
                <input required type="password" value={instForm.password} onChange={(e) => setInstForm({ ...instForm, password: e.target.value })} autoComplete="new-password" />
              </Field>
              <Field label="Select Tier (30-Day Free Trial)" error={instErr}>
                <select value={instForm.plan} onChange={(e) => setInstForm({ ...instForm, plan: e.target.value })}>
                  {plans.map((p) => (
                    <option key={p.id || p.name} value={p.name}>
                      {p.name} (up to {Number(p.studentLimit || 1000).toLocaleString('en-IN')} students)
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
                {busy ? 'Creating Workspace...' : 'Create Institution Account'}
              </button>

              <GoogleSignInButton text="signup_with" label="Register Institution with Google" disabled={busy} onCredential={registerInstitutionWithGoogle} onError={setInstErr} />
            </form>
          )
        ) : activatedUser ? (
          <div>
            <span className="badge ok">Ready to Sign In</span>
            <h3 style={{ marginTop: 12 }}>{activatedUser.name}</h3>
            <p className="muted" style={{ marginTop: 4 }}>
              ID <b>{activatedUser.code}</b> is verified with mobile <b>{activatedUser.phone}</b> at {activatedUser.schoolName}.
            </p>
            <div className="row" style={{ marginTop: 14 }}>
              <Link className="btn" to="/login?mode=user">Proceed to User Login →</Link>
              <button type="button" className="btn ghost" onClick={() => setActivatedUser(null)}>Back</button>
            </div>
          </div>
        ) : (
          <form onSubmit={activateUser}>
            <Field label="School Code">
              <input required value={userForm.schoolCode} onChange={(e) => { setUserForm({ ...userForm, schoolCode: e.target.value }); setActErr(''); }} placeholder="e.g. SVM-1001" />
            </Field>
            <Field label="I am a">
              <select value={userForm.role} onChange={(e) => { setUserForm({ ...userForm, role: e.target.value }); setActErr(''); }}>
                <option>Parent / Student</option>
                <option>Teacher / Faculty</option>
              </select>
            </Field>
            <Field label={userForm.role === 'Teacher / Faculty' ? 'Teacher Username' : 'Student Admission Number'}>
              <input required value={userForm.code} onChange={(e) => { setUserForm({ ...userForm, code: e.target.value }); setActErr(''); }} placeholder={userForm.role === 'Teacher / Faculty' ? 'e.g. t.rekha' : 'e.g. ADM2401'} />
            </Field>
            <Field label="Registered Mobile Number">
              <input required value={userForm.phone} onChange={(e) => { setUserForm({ ...userForm, phone: e.target.value }); setActErr(''); }} placeholder="10-digit mobile number" />
            </Field>
            <Field label="Link Google Email (Optional)" error={actErr}>
              <input type="email" value={userForm.email} onChange={(e) => { setUserForm({ ...userForm, email: e.target.value }); setActErr(''); }} placeholder="you@gmail.com (for Google Sign-In)" />
            </Field>
            <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
              {busy ? 'Verifying...' : 'Verify & Activate Account'}
            </button>
          </form>
        )}

        <p className="muted" style={{ textAlign: 'center', marginBottom: 0, marginTop: 18, fontSize: 13 }}>
          Already registered? <Link to="/login" style={{ color: 'var(--red)', fontWeight: 700 }}>Sign in here</Link>
        </p>
      </div>
      {toast}
    </div>
  );
}
