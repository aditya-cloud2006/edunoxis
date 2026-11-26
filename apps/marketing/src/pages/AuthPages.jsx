import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { plans, schools, staff, students, teachers } from '@school/shared';
import { Field, GoogleSignInButton, buildSsoLaunchUrl, postApiJson, useToast } from '@school/ui';
import { PORTAL_URLS } from '../config.js';

const SIGNUP_KEY = 'school_erp_marketing_signups_v1';
const TOKEN_KEY = 'school_erp_token';

const postJson = postApiJson;

function mapRoleToPortal(role) {
  if (['PRINCIPAL', 'ACCOUNTANT', 'LIBRARIAN', 'CLERK'].includes(role)) {
    return { url: PORTAL_URLS.schoolAdmin, label: 'Open School Admin Console' };
  }
  if (role === 'TEACHER') {
    return { url: PORTAL_URLS.teacher, label: 'Open Teacher Portal' };
  }
  return { url: PORTAL_URLS.studentApp, label: 'Open Student & Parent Portal' };
}

export function LoginPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'institution' ? 'institution' : 'user';
  const [mode, setMode] = useState(initialMode);

  const [schoolCode, setSchoolCode] = useState('SVM-01');
  const [userType, setUserType] = useState('teacher');
  const [teacherId, setTeacherId] = useState(teachers[0]?.username || 't.mahesh');
  const [teacherPw, setTeacherPw] = useState(teachers[0]?.password || 'teacher@123');
  const [studentPhone, setStudentPhone] = useState(students[5]?.phone || '9827010685');
  const [otp, setOtp] = useState('1234');
  const [otpHint, setOtpHint] = useState('');

  const officeStaff = staff.filter((s) => s.role !== 'Teacher');
  const seededCampuses = schools.slice(0, 2);
  const [schoolName, setSchoolName] = useState(seededCampuses[0]?.name || 'Saraswati Vidya Mandir');
  const [instUser, setInstUser] = useState(officeStaff[0]?.username || 'principal');
  const [instPw, setInstPw] = useState(officeStaff[0]?.password || 'admin@123');

  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [schoolChoices, setSchoolChoices] = useState(null);
  const [pendingGoogleToken, setPendingGoogleToken] = useState('');
  const [session, setSession] = useState(null);

  const saveSessionFromApi = (data, kindLabel) => {
    try {
      if (data.token) localStorage.setItem(TOKEN_KEY, data.token);
    } catch {}
    const portal = mapRoleToPortal(data.user?.role);
    const title = data.student
      ? `${data.student.name} (${data.student.cls})`
      : mode === 'institution'
        ? data.school?.name || schoolName
        : data.user?.name;
    const subtitle = data.student
      ? `Guardian: ${data.user?.name} · ${data.school?.name || ''}`
      : mode === 'institution'
        ? `Signed in as ${data.user?.name} (${data.user?.role})`
        : `${data.user?.subject ? `${data.user.subject} Faculty · ` : ''}${data.school?.name || ''}`;

    const portalUrl = buildSsoLaunchUrl(portal.url, {
      token: data.token || null,
      user: data.user,
      school: data.school,
      student: data.student || null,
    });

    setSession({
      kind: kindLabel || data.user?.role,
      title,
      subtitle,
      portalUrl,
      portalLabel: portal.label,
    });
  };

  const sendOtp = async () => {
    setErr('');
    setOtpHint('');
    if (studentPhone.trim().length < 5) {
      setErr('Please enter a valid registered mobile number');
      return;
    }
    setBusy(true);
    try {
      const data = await postJson('/public/auth/otp/send', {
        schoolCode: schoolCode.trim() || 'SVM-01',
        phone: studentPhone.trim(),
      });
      if (data.demoOtp) {
        setOtp(data.demoOtp);
        setOtpHint(`OTP sent (demo code: ${data.demoOtp})`);
      } else {
        setOtpHint('OTP sent to your registered mobile number.');
      }
    } catch (e) {
      if (e.status) {
        setErr(e.message);
      } else {
        setOtp('1234');
        setOtpHint('Offline demo OTP active: 1234');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUserLogin = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);

    if (userType === 'teacher') {
      try {
        const data = await postJson('/public/auth/login/teacher', {
          schoolCode: schoolCode.trim() || 'SVM-01',
          username: teacherId.trim(),
          password: teacherPw,
        });
        saveSessionFromApi(
          { ...data, user: { ...data.user, username: teacherId.trim().toLowerCase() } },
          'User · Teacher'
        );
        setBusy(false);
        return;
      } catch (apiErr) {
        if (apiErr.status) {
          setErr(apiErr.message);
          setBusy(false);
          return;
        }
      }

      const found = teachers.find(
        (t) => t.username.toLowerCase() === teacherId.trim().toLowerCase() && t.password === teacherPw
      );
      setBusy(false);
      if (!found) {
        setErr('Invalid Teacher Login ID or Password');
        return;
      }
      setSession({
        kind: 'User · Teacher',
        title: found.name,
        subtitle: `${found.subject} Faculty · ${schools[0].name}`,
        portalUrl: buildSsoLaunchUrl(PORTAL_URLS.teacher, {
          user: { name: found.name, role: 'TEACHER', username: found.username },
        }),
        portalLabel: 'Open Teacher Portal',
      });
      return;
    }

    if (studentPhone.trim().length < 5) {
      setErr('Please enter a valid registered mobile number');
      setBusy(false);
      return;
    }
    try {
      const data = await postJson('/public/auth/login/student', {
        schoolCode: schoolCode.trim() || 'SVM-01',
        phone: studentPhone.trim(),
        otp: otp.trim(),
      });
      saveSessionFromApi(data, 'User · Student & Parent');
      setBusy(false);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    if (otp.trim() !== '1234') {
      setErr('Invalid OTP. Use demo OTP: 1234');
      return;
    }
    const foundStudent = students.find((s) => s.phone === studentPhone.trim()) || students[5];
    setSession({
      kind: 'User · Student & Parent',
      title: `${foundStudent.name} (${foundStudent.cls})`,
      subtitle: `Guardian: ${foundStudent.guardian} · ${schools[0].name}`,
      portalUrl: buildSsoLaunchUrl(PORTAL_URLS.studentApp, {
        student: { name: foundStudent.name, admNo: foundStudent.admNo, phone: foundStudent.phone },
      }),
      portalLabel: 'Open Student & Parent Portal',
    });
  };

  const handleInstitutionLogin = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);

    try {
      const data = await postJson('/public/auth/login/institution', {
        schoolCode: schoolCode.trim() || 'SVM-01',
        username: instUser.trim(),
        password: instPw,
      });
      saveSessionFromApi(
        { ...data, user: { ...data.user, username: instUser.trim().toLowerCase() } },
        `Institution · ${data.user?.role}`
      );
      setBusy(false);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    const found = officeStaff.find(
      (s) => s.username.toLowerCase() === instUser.trim().toLowerCase() && s.password === instPw
    );
    setBusy(false);
    if (!found) {
      setErr('Invalid Institution Admin Login ID or Password');
      return;
    }
    setSession({
      kind: `Institution · ${found.role}`,
      title: schoolName,
      subtitle: `Signed in as ${found.name} (${found.role})`,
      portalUrl: buildSsoLaunchUrl(PORTAL_URLS.schoolAdmin, {
        user: { name: found.name, role: found.role.toUpperCase(), username: found.username },
      }),
      portalLabel: 'Open School Admin Console',
    });
  };

  const handleGoogleCredential = async (idToken, chosenSchoolCode) => {
    setErr('');
    setBusy(true);
    try {
      const data = await postJson('/public/auth/google', {
        idToken,
        portal: mode,
        ...(chosenSchoolCode ? { schoolCode: chosenSchoolCode } : {}),
      });
      if (data.requiresSchoolSelection && Array.isArray(data.schools)) {
        setPendingGoogleToken(idToken);
        setSchoolChoices(data.schools);
        setBusy(false);
        return;
      }
      setSchoolChoices(null);
      setPendingGoogleToken('');
      saveSessionFromApi(data, `Google · ${data.user?.role}`);
    } catch (apiErr) {
      setErr(apiErr.message || 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  if (session) {
    return (
      <div className="mkt-auth-wrap">
        <div className="glass-card mkt-auth-box">
          <span className="badge ok">{session.kind}</span>
          <h2 style={{ marginTop: 12 }}>{session.title}</h2>
          <p className="muted" style={{ marginTop: 4 }}>{session.subtitle}</p>
          <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
            Credentials verified. Launch your dedicated workspace below (auto-signed in via SSO).
          </p>
          <div className="row" style={{ marginTop: 18 }}>
            <a className="btn" href={session.portalUrl} target="_blank" rel="noreferrer">
              {session.portalLabel} →
            </a>
            <button type="button" className="btn ghost" onClick={() => setSession(null)}>
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mkt-auth-wrap">
      <div className="glass-card mkt-auth-box">
        <h2 style={{ marginBottom: 4 }}>Sign In to Edunoxis</h2>
        <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
          Sign in with your mobile number, credentials, or Google account.
        </p>

        <div className="mkt-seg" role="tablist" aria-label="Login type">
          <button
            type="button"
            className={mode === 'user' ? 'active' : ''}
            onClick={() => { setMode('user'); setErr(''); setSchoolChoices(null); }}
          >
            Login as User
          </button>
          <button
            type="button"
            className={mode === 'institution' ? 'active' : ''}
            onClick={() => { setMode('institution'); setErr(''); setSchoolChoices(null); }}
          >
            Login as Institution
          </button>
        </div>

        {schoolChoices ? (
          <div>
            <p className="muted" style={{ marginTop: 4 }}>Select your school workspace for this Google account:</p>
            <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
              {schoolChoices.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() => handleGoogleCredential(pendingGoogleToken, s.code)}
                  style={{ justifyContent: 'space-between' }}
                >
                  <span>{s.name}</span>
                  <small className="muted">{s.code}</small>
                </button>
              ))}
            </div>
            <button type="button" className="btn ghost sm" onClick={() => setSchoolChoices(null)}>
              Cancel
            </button>
          </div>
        ) : mode === 'user' ? (
          <form onSubmit={handleUserLogin}>
            <Field label="School Code">
              <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-01" />
            </Field>
            <Field label="Account Role">
              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className={`btn sm ${userType === 'teacher' ? '' : 'ghost'}`}
                  onClick={() => { setUserType('teacher'); setErr(''); setOtpHint(''); }}
                >
                  Teacher
                </button>
                <button
                  type="button"
                  className={`btn sm ${userType === 'student' ? '' : 'ghost'}`}
                  onClick={() => { setUserType('student'); setErr(''); setOtpHint(''); }}
                >
                  Student / Parent
                </button>
              </div>
            </Field>

            {userType === 'teacher' ? (
              <>
                <Field label="Demo Teacher">
                  <select
                    value={teacherId}
                    onChange={(e) => {
                      const t = teachers.find((x) => x.username === e.target.value);
                      setTeacherId(e.target.value);
                      if (t) setTeacherPw(t.password);
                      setErr('');
                    }}
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.username}>{t.name} ({t.subject})</option>
                    ))}
                  </select>
                </Field>
                <Field label="Teacher Login ID">
                  <input required value={teacherId} onChange={(e) => { setTeacherId(e.target.value); setErr(''); }} />
                </Field>
                <Field label="Password" error={err}>
                  <input required type="password" value={teacherPw} onChange={(e) => { setTeacherPw(e.target.value); setErr(''); }} />
                </Field>
              </>
            ) : (
              <>
                <Field label="Demo Student / Parent">
                  <select
                    value={studentPhone}
                    onChange={(e) => {
                      setStudentPhone(e.target.value);
                      setErr('');
                      setOtpHint('');
                    }}
                  >
                    {[students[5], students[0], students[17]].map((s) => (
                      <option key={s.id} value={s.phone}>{s.name} ({s.cls}) · {s.phone}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Registered Mobile Number">
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      className="grow"
                      required
                      value={studentPhone}
                      onChange={(e) => { setStudentPhone(e.target.value); setErr(''); setOtpHint(''); }}
                    />
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={sendOtp}>
                      Send OTP
                    </button>
                  </div>
                </Field>
                <Field label="OTP Verification Code" error={err} hint={otpHint || undefined}>
                  <input required value={otp} onChange={(e) => { setOtp(e.target.value); setErr(''); }} />
                </Field>
              </>
            )}

            <button type="submit" className="btn" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
              {busy ? 'Signing in...' : `Sign In as ${userType === 'teacher' ? 'Teacher' : 'Student / Parent'}`}
            </button>

            <GoogleSignInButton
              text="signin_with"
              label="Sign in with Google"
              disabled={busy}
              onCredential={(idToken) => handleGoogleCredential(idToken)}
              onError={(msg) => setErr(msg)}
            />
          </form>
        ) : (
          <form onSubmit={handleInstitutionLogin}>
            <Field label="Institution Code & Campus">
              <div className="row" style={{ gap: 8 }}>
                <input
                  style={{ width: 108 }}
                  value={schoolCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setSchoolCode(nextCode);
                    const match = seededCampuses.find((s) => s.code.toLowerCase() === nextCode.trim().toLowerCase());
                    if (match) setSchoolName(match.name);
                  }}
                  placeholder="SVM-01"
                />
                <select
                  className="grow"
                  value={schoolName}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setSchoolName(nextName);
                    const picked = seededCampuses.find((s) => s.name === nextName);
                    if (picked?.code) setSchoolCode(picked.code);
                    setErr('');
                  }}
                >
                  {seededCampuses.map((s) => (
                    <option key={s.id} value={s.name}>{s.name} ({s.city})</option>
                  ))}
                </select>
              </div>
            </Field>
            <Field label="Demo Office Role">
              <select
                value={instUser}
                onChange={(e) => {
                  const found = officeStaff.find((x) => x.username === e.target.value);
                  setInstUser(e.target.value);
                  if (found) setInstPw(found.password);
                  setErr('');
                }}
              >
                {officeStaff.map((s) => (
                  <option key={s.id} value={s.username}>{s.name} ({s.role})</option>
                ))}
              </select>
            </Field>
            <Field label="Institution Login ID">
              <input required value={instUser} onChange={(e) => { setInstUser(e.target.value); setErr(''); }} />
            </Field>
            <Field label="Password" error={err}>
              <input required type="password" value={instPw} onChange={(e) => { setInstPw(e.target.value); setErr(''); }} />
            </Field>
            <button type="submit" className="btn" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
              {busy ? 'Signing in...' : 'Sign In as Institution'}
            </button>

            <GoogleSignInButton
              text="signin_with"
              label="Sign in with Google (Institution)"
              disabled={busy}
              onCredential={(idToken) => handleGoogleCredential(idToken)}
              onError={(msg) => setErr(msg)}
            />
          </form>
        )}

        <p className="muted" style={{ textAlign: 'center', marginBottom: 0, marginTop: 18, fontSize: 13 }}>
          New school or user? <Link to="/signup" style={{ color: 'var(--red)', fontWeight: 700 }}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}

export function SignupPage() {
  const [params] = useSearchParams();
  const initialPlan = params.get('plan') || 'Standard';
  const [mode, setMode] = useState('institution');
  const [toast, setToast] = useToast();
  const [busy, setBusy] = useState(false);

  const [instForm, setInstForm] = useState({
    schoolName: '',
    city: '',
    adminName: '',
    email: '',
    phone: '',
    studentsCount: '500',
    plan: plans.some((p) => p.name === initialPlan) ? initialPlan : 'Standard',
  });
  const [createdInst, setCreatedInst] = useState(null);

  const [userForm, setUserForm] = useState({
    schoolCode: 'SVM-01',
    role: 'Parent / Student',
    code: 'ADM2406',
    phone: '9827010685',
    email: '',
  });
  const [activatedUser, setActivatedUser] = useState(null);
  const [actErr, setActErr] = useState('');

  const registerInstitution = async (e) => {
    e.preventDefault();
    if (!instForm.schoolName.trim() || !instForm.adminName.trim() || !instForm.email.trim()) {
      setToast('Please complete all required school fields');
      return;
    }
    setBusy(true);
    try {
      const data = await postJson('/public/auth/signup-institution', {
        schoolName: instForm.schoolName.trim(),
        city: instForm.city.trim(),
        adminName: instForm.adminName.trim(),
        email: instForm.email.trim(),
        phone: instForm.phone.trim(),
        planName: instForm.plan,
      });
      if (data.token) {
        try { localStorage.setItem(TOKEN_KEY, data.token); } catch {}
      }
      const launchUrl = buildSsoLaunchUrl(PORTAL_URLS.schoolAdmin, {
        token: data.token,
        user: { ...data.user, username: data.credentials.username },
        school: data.school,
      });
      setCreatedInst({
        schoolName: data.school.name,
        plan: instForm.plan,
        schoolCode: data.credentials.schoolCode,
        adminUsername: data.credentials.username,
        tempPassword: data.credentials.tempPassword,
        launchUrl,
      });
      setToast('Institution trial account created!');
      setBusy(false);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setToast(apiErr.message);
        setBusy(false);
        return;
      }
    }

    const prefix = instForm.schoolName.trim().replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'SCH';
    const record = {
      ...instForm,
      schoolCode: `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`,
      adminUsername: 'principal',
      tempPassword: `erp@${Math.floor(1000 + Math.random() * 9000)}`,
      launchUrl: PORTAL_URLS.schoolAdmin,
    };
    try {
      const prev = JSON.parse(localStorage.getItem(SIGNUP_KEY) || '[]');
      localStorage.setItem(SIGNUP_KEY, JSON.stringify([record, ...prev]));
    } catch {}
    setCreatedInst(record);
    setBusy(false);
    setToast('Institution trial account created!');
  };

  const registerInstitutionWithGoogle = async (idToken) => {
    if (!instForm.schoolName.trim() || !instForm.city.trim() || !instForm.phone.trim()) {
      setToast('Enter School Name, City, and Phone first, then click Register Institution with Google');
      return;
    }
    setBusy(true);
    try {
      const data = await postJson('/public/auth/google/signup-institution', {
        idToken,
        schoolName: instForm.schoolName.trim(),
        city: instForm.city.trim(),
        phone: instForm.phone.trim(),
        planName: instForm.plan,
      });
      if (data.token) {
        try { localStorage.setItem(TOKEN_KEY, data.token); } catch {}
      }
      setCreatedInst({
        schoolName: data.school.name,
        plan: instForm.plan,
        schoolCode: data.school.code,
        adminUsername: `${data.user.name} (Google Linked)`,
        tempPassword: 'Sign in with Google',
        launchUrl: buildSsoLaunchUrl(PORTAL_URLS.schoolAdmin, {
          token: data.token,
          user: { ...data.user, username: 'principal' },
          school: data.school,
        }),
      });
      setToast('Institution registered & linked to your Google account!');
    } catch (err) {
      setToast(err.message || 'Google registration failed');
    } finally {
      setBusy(false);
    }
  };

  const activateUser = async (e) => {
    e.preventDefault();
    setActErr('');
    if (!userForm.code.trim() || !userForm.phone.trim()) {
      setActErr('Please enter your ID/Admission No. and mobile number');
      return;
    }
    setBusy(true);
    try {
      const data = await postJson('/public/auth/activate-user', {
        schoolCode: userForm.schoolCode.trim() || 'SVM-01',
        role: userForm.role === 'Teacher / Faculty' ? 'teacher' : 'student',
        code: userForm.code.trim(),
        phone: userForm.phone.trim(),
        ...(userForm.email.trim() ? { email: userForm.email.trim() } : {}),
      });
      setActivatedUser({
        role: data.role === 'TEACHER' ? 'Teacher / Faculty' : 'Parent / Student',
        name: data.name,
        code: userForm.code.trim().toUpperCase(),
        phone: userForm.phone.trim(),
        schoolName: data.school?.name || userForm.schoolCode,
      });
      setToast('Account verified & activated!');
      setBusy(false);
      return;
    } catch (apiErr) {
      if (apiErr.status) {
        setActErr(apiErr.message);
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    setActivatedUser({ ...userForm });
    setToast('Account verification ready');
  };

  return (
    <div className="mkt-auth-wrap">
      <div className="glass-card mkt-auth-box">
        <h2 style={{ marginBottom: 4 }}>Get Started with Edunoxis</h2>
        <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
          Onboard a new institution with a 30-day free trial or activate an existing user account.
        </p>

        <div className="mkt-seg" role="tablist" aria-label="Signup type">
          <button
            type="button"
            className={mode === 'institution' ? 'active' : ''}
            onClick={() => { setMode('institution'); setCreatedInst(null); setActErr(''); }}
          >
            Register Institution
          </button>
          <button
            type="button"
            className={mode === 'user' ? 'active' : ''}
            onClick={() => { setMode('user'); setActivatedUser(null); setActErr(''); }}
          >
            Activate User Account
          </button>
        </div>

        {mode === 'institution' ? (
          createdInst ? (
            <div>
              <span className="badge ok">30-Day Free Trial Active</span>
              <h3 style={{ marginTop: 12 }}>{createdInst.schoolName}</h3>
              <p className="muted" style={{ marginTop: 4 }}>
                Your institution workspace has been provisioned on the {createdInst.plan} plan.
              </p>
              <div className="list-item"><small className="grow">School Code</small><b>{createdInst.schoolCode}</b></div>
              <div className="list-item"><small className="grow">Admin Login ID</small><b>{createdInst.adminUsername}</b></div>
              <div className="list-item"><small className="grow">Credentials / Method</small><b>{createdInst.tempPassword}</b></div>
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
              <div className="row">
                <div className="grow">
                  <Field label="City">
                    <input required value={instForm.city} onChange={(e) => setInstForm({ ...instForm, city: e.target.value })} placeholder="e.g. Bhopal" />
                  </Field>
                </div>
                <div className="grow">
                  <Field label="Estimated Students">
                    <input type="number" min="10" value={instForm.studentsCount} onChange={(e) => setInstForm({ ...instForm, studentsCount: e.target.value })} />
                  </Field>
                </div>
              </div>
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
              <Field label="Select Plan (30-Day Free Trial)">
                <select value={instForm.plan} onChange={(e) => setInstForm({ ...instForm, plan: e.target.value })}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.name}>{p.name} — ₹{p.price.toLocaleString('en-IN')}/mo (up to {p.studentLimit} students)</option>
                  ))}
                </select>
              </Field>
              <button type="submit" className="btn" disabled={busy} style={{ width: '100%' }}>
                {busy ? 'Creating Workspace...' : 'Create Institution Account'}
              </button>

              <GoogleSignInButton
                text="signup_with"
                label="Register Institution with Google"
                disabled={busy}
                onCredential={registerInstitutionWithGoogle}
                onError={(msg) => setToast(msg)}
              />
            </form>
          )
        ) : activatedUser ? (
          <div>
            <span className="badge ok">Ready to Sign In</span>
            <h3 style={{ marginTop: 12 }}>{activatedUser.name || `${activatedUser.role} Activated`}</h3>
            <p className="muted" style={{ marginTop: 4 }}>
              ID <b>{activatedUser.code}</b> is verified with mobile <b>{activatedUser.phone}</b>
              {activatedUser.schoolName ? ` at ${activatedUser.schoolName}` : ''}.
            </p>
            <div className="row" style={{ marginTop: 14 }}>
              <Link className="btn" to="/login?mode=user">Proceed to User Login →</Link>
              <button type="button" className="btn ghost" onClick={() => setActivatedUser(null)}>Back</button>
            </div>
          </div>
        ) : (
          <form onSubmit={activateUser}>
            <Field label="School Code">
              <input required value={userForm.schoolCode} onChange={(e) => { setUserForm({ ...userForm, schoolCode: e.target.value }); setActErr(''); }} placeholder="SVM-01" />
            </Field>
            <Field label="I am a">
              <select
                value={userForm.role}
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setUserForm({
                    ...userForm,
                    role: nextRole,
                    code: nextRole === 'Teacher / Faculty' ? 't.mahesh' : 'ADM2406',
                    phone: nextRole === 'Teacher / Faculty' ? '9826011111' : '9827010685',
                  });
                  setActErr('');
                }}
              >
                <option>Parent / Student</option>
                <option>Teacher / Faculty</option>
              </select>
            </Field>
            <Field label={userForm.role === 'Teacher / Faculty' ? 'School Staff ID' : 'Student Admission Number'}>
              <input required value={userForm.code} onChange={(e) => { setUserForm({ ...userForm, code: e.target.value }); setActErr(''); }} placeholder={userForm.role === 'Teacher / Faculty' ? 'e.g. t.mahesh' : 'e.g. ADM2406'} />
            </Field>
            <Field label="Registered Mobile Number">
              <input required value={userForm.phone} onChange={(e) => { setUserForm({ ...userForm, phone: e.target.value }); setActErr(''); }} placeholder="Mobile number on school record" />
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
