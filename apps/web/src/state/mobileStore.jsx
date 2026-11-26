import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { PortalAuthProvider, TODAY, TODAY_LABEL, usePortalAuth } from '@school/store';

export { TODAY, TODAY_LABEL };

const MobileUiCtx = createContext(null);

function MobileUiBridge({ children }) {
  const auth = usePortalAuth();
  const [theme, setTheme] = useState(() => {
    try {
      return document.documentElement.dataset.theme || localStorage.getItem('edunoxis_mobile_theme') || 'light';
    } catch {
      return 'light';
    }
  });
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('edunoxis_mobile_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? '' : cur)), 2600);
  }, []);

  return (
    <MobileUiCtx.Provider value={{ ...auth, theme, toggleTheme, toastMsg, showToast }}>
      {children}
    </MobileUiCtx.Provider>
  );
}

export function MobileStoreProvider({ children }) {
  return (
    <PortalAuthProvider portalKey="web">
      <MobileUiBridge>{children}</MobileUiBridge>
    </PortalAuthProvider>
  );
}

export function useMobileStore() {
  const ctx = useContext(MobileUiCtx);
  if (!ctx) throw new Error('useMobileStore must be used inside MobileStoreProvider');
  return ctx;
}
