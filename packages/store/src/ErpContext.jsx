import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  clearStoredSession,
  consumeSsoLaunchHash,
  createPortalClient,
  defaultQueryClient,
  getPortalStorageKey,
  installGlobalErrorReporting,
  QueryProvider,
  readStoredSession,
  writeStoredSession,
} from '@school/ui';

function getTodayIST() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

export const TODAY = getTodayIST();
export const TODAY_LABEL = new Date(`${TODAY}T00:00:00`).toLocaleDateString('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const AuthCtx = createContext(null);

function PortalAuthInner({ portalKey, children }) {
  const queryClient = useQueryClient();
  const storageKey = useMemo(() => getPortalStorageKey(portalKey), [portalKey]);

  const [session, setSessionState] = useState(() => {
    consumeSsoLaunchHash(storageKey);
    return readStoredSession(storageKey);
  });
  const [status, setStatus] = useState(() => (readStoredSession(storageKey)?.token ? 'checking' : 'unauthenticated'));
  const [authError, setAuthError] = useState('');
  const [authConfig, setAuthConfig] = useState({ signupEnabled: false, googleEnabled: false, googleClientId: null, demoOtp: false });

  useEffect(() => installGlobalErrorReporting(portalKey), [portalKey]);

  const handleUnauthorized = useCallback(() => {
    clearStoredSession(storageKey);
    setSessionState(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [storageKey, queryClient]);

  const handlePasswordChangeRequired = useCallback(() => {
    setStatus('password_change_required');
  }, []);

  const client = useMemo(
    () =>
      createPortalClient({
        tokenKey: storageKey,
        onUnauthorized: handleUnauthorized,
        onPasswordChangeRequired: handlePasswordChangeRequired,
      }),
    [storageKey, handleUnauthorized, handlePasswordChangeRequired]
  );

  const applySession = useCallback(
    (data, remember = false) => {
      if (!data?.token) {
        clearStoredSession(storageKey);
        setSessionState(null);
        setStatus('unauthenticated');
        return null;
      }
      const saved = writeStoredSession(storageKey, data, remember);
      setSessionState(saved);
      setAuthError('');
      setStatus(saved?.user?.mustChangePassword ? 'password_change_required' : 'authenticated');
      return saved;
    },
    [storageKey]
  );

  const refreshMe = useCallback(async () => {
    const existing = readStoredSession(storageKey);
    if (!existing?.token) {
      setSessionState(null);
      setStatus('unauthenticated');
      return null;
    }
    try {
      const data = await client.get('/api/v1/public/auth/me');
      return applySession(
        { token: existing.token, user: data.user, school: data.user?.school || data.school || existing.school },
        false
      );
    } catch (err) {
      if (err?.status === 401 || err?.code === 'TOKEN_REVOKED' || err?.status === 403) {
        if (err?.code === 'PASSWORD_CHANGE_REQUIRED') {
          setStatus('password_change_required');
          return null;
        }
        clearStoredSession(storageKey);
        setSessionState(null);
        setStatus('unauthenticated');
        setAuthError(err?.message || '');
      }
      return null;
    }
  }, [client, storageKey, applySession]);

  useEffect(() => {
    let active = true;
    client
      .get('/api/v1/public/auth/config', { skipAuth: true })
      .then((cfg) => {
        if (active && cfg) setAuthConfig(cfg);
      })
      .catch(() => {});
    if (readStoredSession(storageKey)?.token) {
      refreshMe();
    }
    return () => {
      active = false;
    };
  }, [client, storageKey, refreshMe]);

  const logout = useCallback(async () => {
    try {
      if (readStoredSession(storageKey)?.token) {
        await client.post('/api/v1/public/auth/logout-all', {});
      }
    } catch {
      // Clear local session even if server revoke failed
    } finally {
      clearStoredSession(storageKey);
      setSessionState(null);
      setStatus('unauthenticated');
      queryClient.clear();
    }
  }, [client, storageKey, queryClient]);

  const value = useMemo(
    () => ({
      portalKey,
      storageKey,
      client,
      session,
      user: session?.user || null,
      school: session?.school || null,
      token: session?.token || null,
      status,
      authError,
      setAuthError,
      authConfig,
      setAuthenticatedSession: applySession,
      refreshMe,
      logout,
      clearQueryCache: () => queryClient.clear(),
    }),
    [portalKey, storageKey, client, session, status, authError, authConfig, applySession, refreshMe, logout, queryClient]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function PortalAuthProvider({ portalKey = 'default', children }) {
  return (
    <QueryProvider client={defaultQueryClient}>
      <PortalAuthInner portalKey={portalKey}>{children}</PortalAuthInner>
    </QueryProvider>
  );
}

export function usePortalAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('usePortalAuth must be used inside PortalAuthProvider');
  return ctx;
}

// Legacy symbol aliases kept only for auth shell backwards compatibility (no mock data)
export const ErpProvider = PortalAuthProvider;
export const useErp = usePortalAuth;
