export const DEFAULT_API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || 'http://localhost:4000/api/v1';

export function getApiBaseUrl() {
  return DEFAULT_API_BASE;
}

/**
 * Shared JSON POST helper for all web portals with structured API error propagation.
 */
export async function postApiJson(path, payload, apiBase = DEFAULT_API_BASE) {
  const res = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || 'Request failed');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

/**
 * Encodes an authenticated session into the destination URL hash fragment (#sso=...)
 * so logging in on the Marketing app seamlessly opens any portal without a duplicate login prompt.
 */
export function buildSsoLaunchUrl(portalUrl, payload) {
  if (!payload || typeof payload !== 'object') return portalUrl;
  try {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `${portalUrl}#sso=${b64}`;
  } catch {
    return portalUrl;
  }
}

/**
 * Consumes `#sso=...` from the URL hash on portal mount, persists JWT if present,
 * and cleans the address bar cleanly via replaceState.
 */
export function consumeSsoLaunchHash(tokenStorageKey = 'school_erp_token') {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  const match = hash.match(/^#sso=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  try {
    const padded = match[1].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((match[1].length + 3) % 4);
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (data?.token) {
      try { localStorage.setItem(tokenStorageKey, data.token); } catch {}
    }
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {}
    return data;
  } catch {
    return null;
  }
}
