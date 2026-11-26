import { useState } from 'react';
import { ChangePasswordCard, ErrorBoundary, LoadingState } from '@school/ui';
import { LoginScreen } from './screens/LoginScreen.jsx';
import { StudentApp } from './screens/StudentApp.jsx';
import { TeacherApp } from './screens/TeacherApp.jsx';
import { MobileStoreProvider, useMobileStore } from './state/mobileStore.jsx';

function MobileStage() {
  const store = useMobileStore();
  const [frameMode, setFrameMode] = useState(true);

  let screen = <LoginScreen />;
  if (store.status === 'checking') {
    screen = (
      <div className="mob-scroll" style={{ justifyContent: 'center' }}>
        <LoadingState label="Restoring session…" rows={3} />
      </div>
    );
  } else if (store.status === 'password_change_required') {
    screen = (
      <div className="mob-scroll">
        <ChangePasswordCard
          client={store.client}
          onLogout={store.logout}
          onChanged={(res) => store.setAuthenticatedSession({ token: res.token, user: { ...store.user, mustChangePassword: false }, school: store.school }, false)}
        />
      </div>
    );
  } else if (store.status === 'authenticated') {
    if (store.user?.role === 'TEACHER') screen = <TeacherApp />;
    else if (store.user?.role === 'STUDENT_PARENT') screen = <StudentApp />;
  }

  return (
    <div className={`mob-stage ${frameMode ? '' : 'full'}`}>
      <div className="mob-stage-bar">
        <div className="mob-stage-brand">
          <span className="mob-stage-dot" />
          <span>Edunoxis Mobile Preview</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="mob-chip" onClick={() => setFrameMode((f) => !f)}>
            {frameMode ? 'Full Screen' : 'Phone Frame'}
          </button>
          <button type="button" className="mob-chip" onClick={store.toggleTheme}>
            {store.theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
      </div>

      <div className="mob-device">
        {screen}
        {store.toastMsg && <div className="mob-toast">{store.toastMsg}</div>}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MobileStoreProvider>
        <MobileStage />
      </MobileStoreProvider>
    </ErrorBoundary>
  );
}
