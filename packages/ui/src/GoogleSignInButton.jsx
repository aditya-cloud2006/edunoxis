import { useEffect, useRef, useState } from 'react';
import { DEFAULT_API_BASE } from './apiClient.js';

const ENV_GOOGLE_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_CLIENT_ID) || '';

let configPromise = null;
let gsiScriptPromise = null;

function fetchAuthConfig(apiBase) {
  if (!configPromise) {
    configPromise = fetch(`${apiBase}/public/auth/config`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return configPromise;
}

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser window'));
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-gsi-client="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.google));
        existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services')));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.gsiClient = '1';
      script.onload = () => resolve(window.google);
      script.onerror = () => reject(new Error('Failed to load Google Identity Services script'));
      document.head.appendChild(script);
    });
  }
  return gsiScriptPromise;
}

function GoogleLogoSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.45c-.24 1.25-.98 2.31-2.08 3.02l3.36 2.61c1.96-1.81 3.09-4.47 3.09-7.63 0-.73-.07-1.43-.19-2.1H12z"
      />
      <path
        fill="#4285F4"
        d="M12 22c2.8 0 5.15-.93 6.87-2.51l-3.36-2.61c-.93.62-2.12.99-3.51.99-2.7 0-4.98-1.82-5.8-4.27H2.73v2.69C4.44 19.71 7.95 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.2 13.6A5.99 5.99 0 0 1 5.88 12c0-.56.1-1.1.32-1.6V7.71H2.73A9.97 9.97 0 0 0 2 12c0 1.61.39 3.13 1.08 4.49l3.12-2.89z"
      />
      <path
        fill="#34A853"
        d="M12 6.13c1.52 0 2.89.52 3.97 1.55l2.98-2.98C17.14 3.01 14.8 2 12 2 7.95 2 4.44 4.29 2.73 7.71l3.47 2.69C7.02 7.95 9.3 6.13 12 6.13z"
      />
    </svg>
  );
}

/**
 * Genuine Google Sign-In button backed by official Google Identity Services (GSI).
 * Emits a cryptographic Google ID token to `onCredential(idToken)` when clicked and signed in.
 */
export function GoogleSignInButton({
  onCredential,
  onError,
  apiBase = DEFAULT_API_BASE,
  text = 'continue_with',
  label = 'Continue with Google',
  disabled = false,
}) {
  const btnRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;

  const [clientId, setClientId] = useState(ENV_GOOGLE_ID);
  const [gsiReady, setGsiReady] = useState(false);
  const [setupHint, setSetupHint] = useState(false);

  useEffect(() => {
    let active = true;
    if (ENV_GOOGLE_ID) {
      setClientId(ENV_GOOGLE_ID);
      return;
    }
    fetchAuthConfig(apiBase).then((cfg) => {
      if (!active) return;
      if (cfg?.googleEnabled && cfg?.googleClientId) {
        setClientId(cfg.googleClientId);
      }
    });
    return () => {
      active = false;
    };
  }, [apiBase]);

  useEffect(() => {
    if (!clientId || !btnRef.current) return;
    let cancelled = false;
    loadGoogleIdentityScript()
      .then((google) => {
        if (cancelled || !btnRef.current || !google?.accounts?.id) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => {
            if (resp?.credential) {
              callbackRef.current?.(resp.credential);
            } else {
              onError?.('Google did not return an ID token.');
            }
          },
        });
        btnRef.current.innerHTML = '';
        const theme = document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline';
        google.accounts.id.renderButton(btnRef.current, {
          type: 'standard',
          theme,
          size: 'large',
          text,
          shape: 'pill',
          width: 340,
        });
        setGsiReady(true);
      })
      .catch(() => {
        if (!cancelled) setGsiReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, text, onError]);

  return (
    <div style={{ marginTop: 12 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          margin: '10px 0 12px',
          color: 'var(--muted)',
          fontSize: 12,
        }}
      >
        <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        <span>OR</span>
        <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      {clientId ? (
        <div
          ref={btnRef}
          style={{
            display: 'flex',
            justifyContent: 'center',
            minHeight: 42,
            opacity: disabled ? 0.6 : 1,
            pointerEvents: disabled ? 'none' : 'auto',
          }}
        />
      ) : null}

      {!clientId || !gsiReady ? (
        <button
          type="button"
          className="btn ghost"
          disabled={disabled}
          onClick={() => {
            if (!clientId) {
              setSetupHint(true);
              onError?.('Google Sign-In requires GOOGLE_CLIENT_ID in apps/api/.env (no fake Google login is used).');
            } else if (window.google?.accounts?.id) {
              window.google.accounts.id.prompt();
            }
          }}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            borderColor: 'var(--border)',
            background: 'var(--panel)',
          }}
        >
          <GoogleLogoSvg />
          <span>{label}</span>
        </button>
      ) : null}

      {setupHint && !clientId ? (
        <div
          style={{
            marginTop: 8,
            padding: '10px 12px',
            borderRadius: 12,
            fontSize: 12,
            lineHeight: 1.5,
            background: 'var(--panel2)',
            border: '1px solid var(--red-soft)',
            color: 'var(--text)',
          }}
        >
          <b>Google Cloud OAuth Client ID Required:</b> Add your Web Client ID to{' '}
          <code>GOOGLE_CLIENT_ID</code> in <code>apps/api/.env</code> and restart the backend API to open Google&apos;s official popup.
        </div>
      ) : null}
    </div>
  );
}
