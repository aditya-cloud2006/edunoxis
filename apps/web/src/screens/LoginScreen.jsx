import { useState } from 'react';
import { GoogleSignInButton } from '@school/ui';
import { HeroBanner, Icon } from '../components/MobileUi.jsx';
import { useMobileStore } from '../state/mobileStore.jsx';

export function LoginScreen() {
  const store = useMobileStore();
  const [isTeacher, setIsTeacher] = useState(false);
  const [busy, setBusy] = useState(false);
  const [schoolCode, setSchoolCode] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpHint, setOtpHint] = useState('');
  const [teacherUser, setTeacherUser] = useState('');
  const [teacherPw, setTeacherPw] = useState('');
  const [pendingGoogle, setPendingGoogle] = useState(null);
  const [err, setErr] = useState(store.authError || '');

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');

    try {
      if (isTeacher) {
        const data = await store.client.post(
          '/api/v1/public/auth/login/teacher',
          { schoolCode: schoolCode.trim().toUpperCase(), username: teacherUser.trim(), password: teacherPw },
          { skipAuth: true }
        );
        store.setAuthenticatedSession(data, false);
        return;
      }

      if (!otpSent) {
        const res = await store.client.post(
          '/api/v1/public/auth/otp/send',
          { schoolCode: schoolCode.trim().toUpperCase(), phone: phone.trim() },
          { skipAuth: true }
        );
        setOtpSent(true);
        setOtpHint(
          res?.demoOtp
            ? `OTP dispatched (demo code: ${res.demoOtp})`
            : 'If your mobile number matches a student record, an OTP has been sent.'
        );
        return;
      }

      const res = await store.client.post(
        '/api/v1/public/auth/login/student',
        { schoolCode: schoolCode.trim().toUpperCase(), phone: phone.trim(), otp: otp.trim() },
        { skipAuth: true }
      );
      store.setAuthenticatedSession(res, false);
    } catch (error) {
      setErr(error?.message || 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async (idToken, chosenCode) => {
    setBusy(true);
    setErr('');
    try {
      const data = await store.client.post(
        '/api/v1/public/auth/google',
        {
          idToken,
          portal: 'user',
          ...(chosenCode ? { schoolCode: chosenCode } : schoolCode.trim() ? { schoolCode: schoolCode.trim().toUpperCase() } : {}),
        },
        { skipAuth: true }
      );
      if (data?.requiresSchoolSelection) {
        setPendingGoogle({ idToken, schools: data.schools || [] });
      } else {
        store.setAuthenticatedSession(data, false);
      }
    } catch (error) {
      setErr(error?.message || 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mob-scroll" style={{ justifyContent: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
        <button type="button" className="mob-icon-btn" title="Toggle Theme" onClick={store.toggleTheme}>
          <Icon name={store.theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
      </div>

      <HeroBanner>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '1.4px', opacity: 0.78 }}>EDUNOXIS MOBILE</div>
        <div style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>Campus Companion</div>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>Student, Parent & Teacher Workspace</div>
      </HeroBanner>

      <div className="mob-seg" role="tablist">
        <button type="button" className={!isTeacher ? 'active' : ''} onClick={() => { setIsTeacher(false); setErr(''); setOtpSent(false); }}>
          Parent / Student
        </button>
        <button type="button" className={isTeacher ? 'active' : ''} onClick={() => { setIsTeacher(true); setErr(''); }}>
          Teacher
        </button>
      </div>

      {pendingGoogle ? (
        <div className="mob-card">
          <div style={{ fontSize: 13, marginBottom: 10 }}>Select Institution</div>
          {pendingGoogle.schools.map((sc) => (
            <button
              key={sc.code}
              type="button"
              className="mob-btn ghost"
              style={{ width: '100%', marginBottom: 8 }}
              onClick={() => handleGoogle(pendingGoogle.idToken, sc.code)}
            >
              {sc.name} ({sc.code})
            </button>
          ))}
          <button type="button" className="mob-btn ghost" style={{ width: '100%' }} onClick={() => setPendingGoogle(null)}>Back</button>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label className="mob-label">School Code</label>
            <input className="mob-input" value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="SVM-1001" required />
          </div>

          {!isTeacher ? (
            <>
              <div>
                <label className="mob-label">Guardian Mobile (10 digits)</label>
                <input className="mob-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" required />
              </div>
              {otpSent && (
                <div>
                  <label className="mob-label">OTP Code</label>
                  <input className="mob-input" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter OTP" required />
                </div>
              )}
              {otpHint && <div className="mob-muted" style={{ fontSize: 12 }}>{otpHint}</div>}
            </>
          ) : (
            <>
              <div>
                <label className="mob-label">Teacher Username</label>
                <input className="mob-input" value={teacherUser} onChange={(e) => setTeacherUser(e.target.value)} placeholder="t.rekha" autoComplete="username" required />
              </div>
              <div>
                <label className="mob-label">Password</label>
                <input type="password" className="mob-input" value={teacherPw} onChange={(e) => setTeacherPw(e.target.value)} autoComplete="current-password" required />
              </div>
            </>
          )}

          {err && <div style={{ color: 'var(--m-red)', fontSize: 12, fontWeight: 600 }}>{err}</div>}

          <button type="submit" className="mob-btn" disabled={busy}>
            {busy ? 'Please wait…' : isTeacher ? 'Sign In as Teacher' : otpSent ? 'Verify & Sign In' : 'Send OTP'}
          </button>

          {!isTeacher && otpSent && (
            <button type="button" className="mob-btn ghost" onClick={() => { setOtpSent(false); setOtp(''); }}>
              Change Number / School Code
            </button>
          )}
        </form>
      )}

      {!pendingGoogle && store.authConfig?.googleEnabled && (
        <div style={{ marginTop: 12 }}>
          <GoogleSignInButton onCredential={(tok) => handleGoogle(tok)} onError={setErr} disabled={busy} />
        </div>
      )}
    </div>
  );
}
