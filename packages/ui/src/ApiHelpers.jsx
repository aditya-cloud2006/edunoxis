import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Card, Field } from './ui.jsx';

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 5 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

export function QueryProvider({ children, client = defaultQueryClient }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export { defaultQueryClient };

export function LoadingState({ label = 'Loading…', rows = 4 }) {
  return (
    <Card className="loading-card" aria-busy="true">
      <div className="muted" style={{ fontSize: 13, marginBottom: 12, fontWeight: 600 }}>{label}</div>
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="skeleton" style={{ height: idx === 0 ? 22 : 16, width: idx === rows - 1 ? '68%' : '100%' }} />
        ))}
      </div>
    </Card>
  );
}

export function ErrorState({ error, onRetry, title = 'Could not load data' }) {
  const status = error?.status;
  const code = error?.code;
  const message =
    status === 403
      ? error?.message || 'You do not have permission for this section.'
      : status === 429
      ? error?.message || 'Too many requests. Please wait a few seconds and retry.'
      : error?.message || 'Something went wrong while communicating with the server.';

  return (
    <Card className="error-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <strong style={{ display: 'block', marginBottom: 4 }}>{title}</strong>
          <div className="muted" style={{ fontSize: 13 }}>{message}</div>
          {code && <small className="muted" style={{ display: 'inline-block', marginTop: 4 }}>Code: {code}</small>}
        </div>
        {onRetry && (
          <button type="button" className="btn ghost sm" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    </Card>
  );
}

export function EmptyState({ title = 'No records found', subtitle, action }) {
  return (
    <Card className="empty-state">
      <strong style={{ display: 'block', marginBottom: 4 }}>{title}</strong>
      {subtitle && <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>{subtitle}</p>}
      {action}
    </Card>
  );
}

export function PaginationBar({ pagination, onPageChange }) {
  if (!pagination || pagination.pages <= 1) return null;
  const { page, pages, total, limit } = pagination;
  return (
    <div className="pagination-bar no-print">
      <small className="muted">
        Page {page} of {pages} ({total} total{limit ? `, ${limit}/page` : ''})
      </small>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          ← Previous
        </button>
        <button type="button" className="btn ghost sm" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next →
        </button>
      </div>
    </div>
  );
}

export function OneTimeSecretBanner({ title = 'One-Time Temporary Credentials', items = [], onDismiss }) {
  const [copied, setCopied] = useState(false);
  if (!items.length) return null;

  const summary = items.map((it) => `${it.label}: ${it.value}`).join('\n');
  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <Card className="secret-box" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <strong>{title}</strong>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn ghost sm" onClick={copy}>
            {copied ? 'Copied' : 'Copy Credentials'}
          </button>
          {onDismiss && (
            <button type="button" className="btn ghost sm" onClick={onDismiss}>
              Dismiss
            </button>
          )}
        </div>
      </div>
      <div className="banner-warn" style={{ fontSize: 12, marginBottom: 10 }}>
        Save this temporary password now. It is shown only once and must be changed on first sign-in.
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        {items.map((it) => (
          <div key={it.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, gap: 12 }}>
            <span className="muted">{it.label}</span>
            <code style={{ fontWeight: 700 }}>{it.value}</code>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function ChangePasswordCard({ client, onChanged, onLogout, title = 'Set a New Password' }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validateStrong = (pw) => {
    if (pw.length < 10 || pw.length > 72) return 'Password must be 10–72 characters long.';
    if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) {
      return 'Include at least 1 uppercase letter, 1 lowercase letter, and 1 number.';
    }
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!currentPassword) return setError('Enter your current / temporary password.');
    const weak = validateStrong(newPassword);
    if (weak) return setError(weak);
    if (newPassword !== confirmPassword) return setError('New password and confirmation do not match.');
    if (newPassword === currentPassword) return setError('New password must differ from current password.');

    setSubmitting(true);
    try {
      const res = await client.post('/api/v1/public/auth/change-password', {
        currentPassword,
        newPassword,
      });
      onChanged?.(res);
    } catch (err) {
      setError(err?.message || 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="landing" style={{ minHeight: '75vh' }}>
      <Card style={{ maxWidth: 440, width: '100%', textAlign: 'left', padding: 26 }}>
        <h2 style={{ margin: '0 0 6px' }}>{title}</h2>
        <p className="muted" style={{ margin: '0 0 16px', fontSize: 13 }}>
          Your account requires a personal strong password before accessing portal operations.
        </p>
        <form onSubmit={submit}>
          <Field label="Current / Temporary Password">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          <Field label="New Password" hint="Min 10 characters with uppercase, lowercase, and a number">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </Field>
          <Field label="Confirm New Password">
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </Field>
          {error && <div className="error-text" style={{ marginBottom: 10 }}>{error}</div>}
          <div className="row" style={{ gap: 10, marginTop: 14 }}>
            <button type="submit" className="btn" disabled={submitting} style={{ flex: 1 }}>
              {submitting ? 'Updating…' : 'Update Password & Continue'}
            </button>
            {onLogout && (
              <button type="button" className="btn ghost" onClick={onLogout} disabled={submitting}>
                Sign Out
              </button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
