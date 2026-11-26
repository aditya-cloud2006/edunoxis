import React, { useState } from 'react';
import { HeroBanner, Icon } from '../components/MobileUi.jsx';
import { SCHOOL_NAME, SEED_STUDENTS, SEED_TEACHERS, useMobileStore } from '../state/mobileStore.jsx';

export function LoginScreen() {
  const store = useMobileStore();
  const [isTeacher, setIsTeacher] = useState(false);
  const [busy, setBusy] = useState(false);
  const [schoolCode, setSchoolCode] = useState('SVM-01');
  const [phone, setPhone] = useState(SEED_STUDENTS[0].phone);
  const [otp, setOtp] = useState('1234');
  const [otpSent, setOtpSent] = useState(false);
  const [otpHint, setOtpHint] = useState('');
  const [teacherUser, setTeacherUser] = useState(SEED_TEACHERS[1].username);
  const [teacherPw, setTeacherPw] = useState(SEED_TEACHERS[1].password);
  const [err, setErr] = useState('');

  const [serverOpen, setServerOpen] = useState(false);
  const [serverDraft, setServerDraft] = useState(store.apiBaseUrl);
  const [googleModal, setGoogleModal] = useState(null);
  const [googleToken, setGoogleToken] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');

    if (isTeacher) {
      const error = await store.signInTeacherRemote(schoolCode, teacherUser, teacherPw);
      setBusy(false);
      if (error) setErr(error);
      return;
    }

    if (!otpSent) {
      const res = await store.sendOtpRemote(schoolCode, phone);
      setBusy(false);
      if (res.error) {
        setErr(res.error);
        return;
      }
      if (res.demoOtp) setOtp(res.demoOtp);
      setOtpSent(true);
      setOtpHint(
        res.demoOtp
          ? `OTP dispatched (demo code: ${res.demoOtp})`
          : `OTP sent to ${phone.trim()}`,
      );
      return;
    }

    const error = await store.signInRemote(schoolCode, phone, otp);
    setBusy(false);
    if (error) setErr(error);
  };

  const handleGoogleTap = async () => {
    setBusy(true);
    setErr('');
    const cfg = await store.fetchAuthConfig();
    setBusy(false);
    setGoogleToken('');
    setGoogleModal({ googleEnabled: cfg?.googleEnabled === true });
  };

  const verifyGoogleToken = async () => {
    const tok = googleToken.trim();
    setGoogleModal(null);
    if (!tok) return;
    setBusy(true);
    const error = await store.signInWithGoogleTokenRemote(tok, schoolCode);
    setBusy(false);
    if (error) setErr(error);
  };

  return (
    <div className="mob-scroll" style={{ justifyContent: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
        <button
          type="button"
          className="mob-icon-btn"
          title="Configure Backend Server URL"
          onClick={() => { setServerDraft(store.apiBaseUrl); setServerOpen(true); }}
        >
          <Icon name="server" size={18} />
        </button>
        <button
          type="button"
          className="mob-icon-btn"
          title="Toggle Theme"
          onClick={store.toggleTheme}
        >
          <Icon name={store.theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
      </div>

      <HeroBanner>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '1.4px', opacity: 0.78 }}>EDUNOXIS</div>
        <div style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>{SCHOOL_NAME}</div>
        <div style={{ fontSize: 13, opacity: 0.82, marginTop: 4 }}>
          {isTeacher ? 'Faculty & Teacher Portal' : 'Student & Parent Portal'}
        </div>
      </HeroBanner>

      <div className="mob-seg" role="tablist" aria-label="Portal Role">
        <button
          type="button"
          className={!isTeacher ? 'active' : ''}
          onClick={() => { setIsTeacher(false); setErr(''); }}
        >
          Student / Parent
        </button>
        <button
          type="button"
          className={isTeacher ? 'active' : ''}
          onClick={() => { setIsTeacher(true); setErr(''); }}
        >
          Teacher
        </button>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="mob-field">
          <label>School Code (e.g. SVM-01)</label>
          <input
            className="mob-input"
            value={schoolCode}
            onChange={(e) => { setSchoolCode(e.target.value.toUpperCase()); setErr(''); }}
          />
        </div>

        {!isTeacher ? (
          <>
            <div>
              <div className="mob-muted" style={{ fontSize: 12, marginBottom: 6 }}>Quick Demo Profile:</div>
              <div className="mob-chips">
                {SEED_STUDENTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`mob-chip ${phone.trim() === s.phone ? 'active' : ''}`}
                    onClick={() => { setPhone(s.phone); setErr(''); }}
                  >
                    {s.name} ({s.cls})
                  </button>
                ))}
              </div>
            </div>

            <div className="mob-field">
              <label>Registered Mobile Number</label>
              <input
                className="mob-input"
                type="tel"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); setErr(''); }}
              />
            </div>

            {otpSent && (
              <div className="mob-field">
                <label>Verification OTP (Demo: 1234)</label>
                <input
                  className="mob-input"
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value); setErr(''); }}
                />
                {otpHint && <div className="mob-muted" style={{ fontSize: 11.5, marginTop: 4 }}>{otpHint}</div>}
              </div>
            )}
          </>
        ) : (
          <>
            <div>
              <div className="mob-muted" style={{ fontSize: 12, marginBottom: 6 }}>Quick Demo Teacher:</div>
              <div className="mob-chips">
                {SEED_TEACHERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`mob-chip ${teacherUser.trim() === t.username ? 'active' : ''}`}
                    onClick={() => { setTeacherUser(t.username); setTeacherPw(t.password); setErr(''); }}
                  >
                    {t.name} ({t.subject})
                  </button>
                ))}
              </div>
            </div>

            <div className="mob-field">
              <label>Teacher Login ID</label>
              <input
                className="mob-input"
                value={teacherUser}
                onChange={(e) => { setTeacherUser(e.target.value); setErr(''); }}
              />
            </div>

            <div className="mob-field">
              <label>Password</label>
              <input
                className="mob-input"
                type="password"
                value={teacherPw}
                onChange={(e) => { setTeacherPw(e.target.value); setErr(''); }}
              />
            </div>
          </>
        )}

        {err && (
          <div style={{ color: 'var(--m-red)', fontSize: 12.5, fontWeight: 700 }}>{err}</div>
        )}

        <button type="submit" className="mob-btn" disabled={busy}>
          {busy ? 'Signing in...' : (isTeacher ? 'Sign In as Teacher' : (otpSent ? 'Sign In' : 'Send OTP'))}
        </button>

        <button type="button" className="mob-btn outline" disabled={busy} onClick={handleGoogleTap}>
          <span style={{ fontWeight: 800, fontSize: 16 }}>G</span> Continue with Google
        </button>
      </form>

      {serverOpen && (
        <div className="mob-overlay" onClick={() => setServerOpen(false)}>
          <div className="mob-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Backend Server URL</h3>
            <p className="mob-muted" style={{ fontSize: 12.5, margin: '0 0 12px' }}>
              Connect to live multi-tenant API (default http://localhost:4000/api/v1) or use offline demo data automatically.
            </p>
            <div className="mob-field">
              <label>API Base URL</label>
              <input
                className="mob-input"
                value={serverDraft}
                onChange={(e) => setServerDraft(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="mob-btn outline sm" onClick={() => setServerOpen(false)}>Cancel</button>
              <button
                type="button"
                className="mob-btn sm"
                onClick={() => {
                  store.setApiBaseUrl(serverDraft);
                  setServerOpen(false);
                  store.showToast('Server URL updated');
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {googleModal && (
        <div className="mob-overlay" onClick={() => setGoogleModal(null)}>
          <div className="mob-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Google Sign-In</h3>
            <p className="mob-muted" style={{ fontSize: 12.5, margin: '0 0 12px' }}>
              {googleModal.googleEnabled
                ? 'Backend Google OAuth is enabled. Paste a verified Google ID token to authenticate directly.'
                : 'Configure GOOGLE_CLIENT_ID in backend apps/api/.env to enable live Google ID token sign-in.'}
            </p>
            {googleModal.googleEnabled && (
              <div className="mob-field">
                <label>Google ID Token</label>
                <input className="mob-input" value={googleToken} onChange={(e) => setGoogleToken(e.target.value)} />
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="mob-btn outline sm" onClick={() => setGoogleModal(null)}>Close</button>
              {googleModal.googleEnabled && (
                <button type="button" className="mob-btn sm" onClick={verifyGoogleToken}>Verify Token</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
