import React, { useState } from 'react';
import { ErrorBoundary } from '@school/ui';
import { LoginScreen } from './screens/LoginScreen.jsx';
import { StudentApp } from './screens/StudentApp.jsx';
import { TeacherApp } from './screens/TeacherApp.jsx';
import { MobileStoreProvider, useMobileStore } from './state/mobileStore.jsx';

function MobileStage() {
  const store = useMobileStore();
  const [frameMode, setFrameMode] = useState(true);

  let screen = <LoginScreen />;
  if (store.currentTeacher) {
    screen = <TeacherApp />;
  } else if (store.currentStudent) {
    screen = <StudentApp />;
  }

  return (
    <div className={`mob-stage ${frameMode ? '' : 'full'}`}>
      <div className="mob-stage-bar">
        <div className="mob-stage-brand">
          <span className="mob-stage-dot" />
          <span>Edunoxis Mobile Preview</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="mob-chip"
            onClick={() => setFrameMode((f) => !f)}
          >
            {frameMode ? 'Full Screen' : 'Phone Frame'}
          </button>
          <button
            type="button"
            className="mob-chip"
            onClick={store.toggleTheme}
          >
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
