export const DEFAULT_API_BASE =
  import.meta.env?.VITE_API_URL ||
  (typeof window !== 'undefined' && window.__API_URL__) ||
  (import.meta.env?.DEV ? 'http://localhost:4000' : '');

export function getApiBaseUrl() {
  const fromEnv = import.meta.env?.VITE_API_URL;
  if (fromEnv) return String(fromEnv).replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const saved = window.localStorage?.getItem('school_erp_api_url');
    if (saved) return String(saved).replace(/\/+$/, '');
    if (window.__API_URL__) return String(window.__API_URL__).replace(/\/+$/, '');
    if (window.location?.port && ['5173', '5174', '5175', '5176', '5177', '5178'].includes(window.location.port)) {
      return `${window.location.protocol}//${window.location.hostname}:4000`;
    }
    return window.location.origin;
  }
  return DEFAULT_API_BASE;
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', details = null, retryAfter = null, requestId = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
    this.requestId = requestId;
  }
}

export function getPortalStorageKey(portal = 'default') {
  return `edunoxis_session_${portal}`;
}

const memorySessions = new Map();

export function readStoredSession(tokenKey = 'edunoxis_session_default') {
  if (memorySessions.has(tokenKey)) return memorySessions.get(tokenKey);
  if (typeof window === 'undefined') return null;
  for (const store of [window.sessionStorage, window.localStorage]) {
    try {
      const raw = store?.getItem(tokenKey);
      if (!raw) continue;
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        if (parsed?.token) {
          memorySessions.set(tokenKey, parsed);
          return parsed;
        }
      } else {
        const wrapped = { token: raw, user: null, school: null };
        memorySessions.set(tokenKey, wrapped);
        return wrapped;
      }
    } catch {
      // Ignore corrupt or blocked storage
    }
  }
  return null;
}

export function writeStoredSession(tokenKey, sessionData, remember = false) {
  if (!sessionData || !sessionData.token) {
    clearStoredSession(tokenKey);
    return null;
  }
  const normalized = {
    token: sessionData.token,
    user: sessionData.user || null,
    school: sessionData.school || null,
  };
  memorySessions.set(tokenKey, normalized);
  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(normalized);
    try {
      window.sessionStorage?.setItem(tokenKey, serialized);
      if (remember) window.localStorage?.setItem(tokenKey, serialized);
      else window.localStorage?.removeItem(tokenKey);
    } catch {
      // Ignore quota / private browsing storage restrictions
    }
  }
  return normalized;
}

export function clearStoredSession(tokenKey) {
  memorySessions.delete(tokenKey);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage?.removeItem(tokenKey);
      window.localStorage?.removeItem(tokenKey);
    } catch {
      // Ignore storage access errors
    }
  }
}

function makeRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function parseSentryDsn(dsn) {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\/+/, '');
    const publicKey = u.username;
    if (!projectId || !publicKey) return null;
    return {
      endpoint: `${u.protocol}//${u.host}/api/${projectId}/envelope/`,
      authHeader: `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=edunoxis-web/0.1`,
    };
  } catch {
    return null;
  }
}

export function reportClientError(error, context = {}) {
  const dsn = import.meta.env?.VITE_SENTRY_DSN;
  if (!dsn || typeof fetch !== 'function') return;
  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;
  try {
    const eventId = makeRequestId().replace(/-/g, '').slice(0, 32);
    const header = JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn });
    const item = JSON.stringify({ type: 'event' });
    const payload = JSON.stringify({
      event_id: eventId,
      level: 'error',
      platform: 'javascript',
      environment: import.meta.env?.MODE || 'production',
      message: error?.message || String(error),
      extra: context,
      exception: {
        values: [
          {
            type: error?.name || 'Error',
            value: error?.message || String(error),
            stacktrace: error?.stack ? { frames: [{ filename: 'bundle', function: String(error.stack).slice(0, 1200) }] } : undefined,
          },
        ],
      },
    });
    fetch(parsed.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope', 'X-Sentry-Auth': parsed.authHeader },
      body: `${header}\n${item}\n${payload}\n`,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Telemetry should never throw
  }
}

export function installGlobalErrorReporting(portalName = 'web') {
  if (typeof window === 'undefined' || !import.meta.env?.VITE_SENTRY_DSN) return () => {};
  const onErr = (ev) => reportClientError(ev.error || new Error(ev.message), { portal: portalName, source: 'window.error' });
  const onRej = (ev) => reportClientError(ev.reason instanceof Error ? ev.reason : new Error(String(ev.reason)), { portal: portalName, source: 'unhandledrejection' });
  window.addEventListener('error', onErr);
  window.addEventListener('unhandledrejection', onRej);
  return () => {
    window.removeEventListener('error', onErr);
    window.removeEventListener('unhandledrejection', onRej);
  };
}

function buildQuery(query) {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function createPortalClient({
  tokenKey = 'edunoxis_session_default',
  baseUrl,
  timeoutMs = 15_000,
  onUnauthorized,
  onPasswordChangeRequired,
  onRateLimited,
  onNetworkError,
  onServerError,
} = {}) {
  const resolveBase = () => String(baseUrl || getApiBaseUrl()).replace(/\/+$/, '');

  async function executeOnce(method, path, { body, query, headers = {}, signal, responseType = 'json', skipAuth = false } = {}) {
    const reqId = headers['X-Request-Id'] || makeRequestId();
    const url = `${resolveBase()}${path.startsWith('/') ? path : `/${path}`}${buildQuery(query)}`;
    const session = !skipAuth ? readStoredSession(tokenKey) : null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Request timeout')), timeoutMs);
    if (signal) {
      if (signal.aborted) controller.abort(signal.reason);
      else signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
    }

    const reqHeaders = {
      'X-Request-Id': reqId,
      ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
      ...headers,
    };

    try {
      const res = await fetch(url, {
        method,
        headers: reqHeaders,
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
        signal: controller.signal,
      });

      if (res.status === 204) return null;

      if (responseType === 'blob') {
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          let parsed = null;
          try { parsed = text ? JSON.parse(text) : null; } catch { /* noop */ }
          throw new ApiError(parsed?.error || `Download failed (${res.status})`, {
            status: res.status,
            code: parsed?.code || 'API_ERROR',
            details: parsed?.details || null,
            requestId: res.headers.get('X-Request-Id') || reqId,
          });
        }
        return await res.blob();
      }

      if (responseType === 'text') {
        const text = await res.text();
        if (!res.ok) {
          let parsed = null;
          try { parsed = text ? JSON.parse(text) : null; } catch { /* noop */ }
          throw new ApiError(parsed?.error || `Request failed (${res.status})`, {
            status: res.status,
            code: parsed?.code || 'API_ERROR',
            details: parsed?.details || null,
            requestId: res.headers.get('X-Request-Id') || reqId,
          });
        }
        return text;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const retryAfterHeader = res.headers.get('Retry-After');
        const retryAfter = retryAfterHeader ? Number(retryAfterHeader) || retryAfterHeader : data?.retryAfterSec ?? null;
        const message =
          res.status === 429
            ? `${data?.error || 'Too many requests.'}${retryAfter ? ` Try again in ${retryAfter}s.` : ' Please wait a moment.'}`
            : data?.error || `Request failed with status ${res.status}`;
        const err = new ApiError(message, {
          status: res.status,
          code: data?.code || 'API_ERROR',
          details: data?.details || null,
          retryAfter,
          requestId: res.headers.get('X-Request-Id') || reqId,
        });

        if (err.status === 401 || err.code === 'TOKEN_REVOKED') {
          if (!skipAuth) clearStoredSession(tokenKey);
          onUnauthorized?.(err);
        } else if (err.status === 403 && err.code === 'PASSWORD_CHANGE_REQUIRED') {
          onPasswordChangeRequired?.(err);
        } else if (err.status === 429) {
          onRateLimited?.(err);
        } else if (err.status >= 500) {
          reportClientError(err, { path, method, requestId: err.requestId });
          onServerError?.(err);
        }
        throw err;
      }
      return data;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      const isTimeout = e?.name === 'AbortError' || String(e?.message || '').includes('timeout');
      const netErr = new ApiError(
        isTimeout ? 'Request timed out. Please check your connection and try again.' : 'Cannot reach the Edunoxis server. Please check your internet connection.',
        { status: 0, code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR', requestId: reqId }
      );
      onNetworkError?.(netErr);
      throw netErr;
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(method, path, opts = {}) {
    const upper = String(method || 'GET').toUpperCase();
    try {
      return await executeOnce(upper, path, opts);
    } catch (err) {
      // Retry GET once automatically only on transient network failure (never retry non-idempotent writes or 4xx/5xx)
      if (upper === 'GET' && err instanceof ApiError && err.status === 0 && !opts.signal?.aborted) {
        await new Promise((r) => setTimeout(r, 400));
        return executeOnce(upper, path, opts);
      }
      throw err;
    }
  }

  return {
    tokenKey,
    getSession: () => readStoredSession(tokenKey),
    setSession: (data, remember = false) => writeStoredSession(tokenKey, data, remember),
    clearSession: () => clearStoredSession(tokenKey),
    request,
    get: (path, opts) => request('GET', path, opts),
    post: (path, body, opts) => request('POST', path, { ...opts, body }),
    put: (path, body, opts) => request('PUT', path, { ...opts, body }),
    patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
    del: (path, opts) => request('DELETE', path, opts),
    downloadBlob: (path, opts) => request('GET', path, { ...opts, responseType: 'blob' }),
  };
}

export async function postApiJson(path, payload, apiBase) {
  const normalizedPath = path.startsWith('/public/') ? `/api/v1${path}` : path;
  const client = createPortalClient({ baseUrl: apiBase || getApiBaseUrl() });
  return client.post(normalizedPath, payload, { skipAuth: true });
}

export function buildSsoLaunchUrl(portalUrl, payload) {
  const cleanUrl = String(portalUrl || '').replace(/#.*$/, '');
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  return `${cleanUrl}#sso=${encodeURIComponent(encoded)}`;
}

export function consumeSsoLaunchHash(tokenStorageKey = 'edunoxis_session_default') {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#sso=')) return null;
  try {
    const encoded = decodeURIComponent(hash.slice(5));
    const jsonStr = decodeURIComponent(escape(atob(encoded)));
    const payload = JSON.parse(jsonStr);
    if (payload?.token) {
      writeStoredSession(tokenStorageKey, payload, false);
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return payload;
  } catch {
    return null;
  }
}

const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function uploadFileWithPresign(client, { file, category = 'ASSIGNMENT' }) {
  if (!file) throw new ApiError('Please choose a file first', { status: 400, code: 'VALIDATION_ERROR' });
  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    throw new ApiError('Only JPEG, PNG, WebP images and PDF files are allowed', { status: 400, code: 'INVALID_FILE_TYPE' });
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError('File must be under 5 MB', { status: 400, code: 'FILE_TOO_LARGE' });
  }

  const presign = await client.post('/api/v1/files/presign-upload', {
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    category,
  });

  const putRes = await fetch(presign.uploadUrl, {
    method: presign.method || 'PUT',
    headers: presign.headers || { 'Content-Type': file.type },
    body: file,
  });
  if (!putRes.ok) {
    throw new ApiError(`Upload to storage failed (${putRes.status})`, { status: putRes.status, code: 'UPLOAD_FAILED' });
  }

  const confirmed = await client.post(`/api/v1/files/${presign.file.id}/confirm`, {});
  return confirmed.file;
}
