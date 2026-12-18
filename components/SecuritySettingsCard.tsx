'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth, useMfa, usePasskeys, type MfaSetupResponse } from '@custom-auth/react';

interface PasskeyItem {
  credentialID: string;
  credentialDeviceType: string;
  credentialBackedUp: boolean;
  transports: string | null;
  createdAt: string;
}

export function SecuritySettingsCard({ mfaEnabled }: { mfaEnabled?: boolean }) {
  const { user, refresh } = useAuth();
  const {
    setupMfa,
    enableMfa,
    disableMfa,
    isLoading: mfaLoading,
    error: mfaError,
    clearError: clearMfaError,
  } = useMfa();
  const {
    registerPasskey,
    isLoading: passkeyLoading,
    error: passkeyError,
    clearError: clearPasskeyError,
  } = usePasskeys();

  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [passkeysLoading, setPasskeysLoading] = useState(true);
  const [passkeyListError, setPasskeyListError] = useState<string | null>(null);
  const [passkeyMessage, setPasskeyMessage] = useState<string | null>(null);

  const [setupData, setSetupData] = useState<MfaSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [mfaMessage, setMfaMessage] = useState<string | null>(null);
  const [localMfaError, setLocalMfaError] = useState<string | null>(null);

  const loadPasskeys = useCallback(async () => {
    setPasskeysLoading(true);
    setPasskeyListError(null);
    try {
      const res = await fetch('/api/passkeys', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as {
        passkeys?: PasskeyItem[];
        error?: string;
      };
      if (!res.ok) {
        setPasskeyListError(data.error ?? 'Failed to load passkeys.');
        return;
      }
      setPasskeys(data.passkeys ?? []);
    } catch {
      setPasskeyListError('Network error while loading passkeys.');
    } finally {
      setPasskeysLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch('/api/passkeys', { credentials: 'include' })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          passkeys?: PasskeyItem[];
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setPasskeyListError(data.error ?? 'Failed to load passkeys.');
          return;
        }
        setPasskeys(data.passkeys ?? []);
      })
      .catch(() => {
        if (!cancelled) setPasskeyListError('Network error while loading passkeys.');
      })
      .finally(() => {
        if (!cancelled) setPasskeysLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleRegisterPasskey() {
    clearPasskeyError();
    setPasskeyMessage(null);
    if (typeof window === 'undefined' || typeof PublicKeyCredential === 'undefined') {
      setPasskeyListError('Passkeys are not supported in this browser.');
      return;
    }
    try {
      await registerPasskey();
      setPasskeyMessage('Passkey registered successfully.');
      await loadPasskeys();
    } catch {
      // Error surfaced via passkeyError
    }
  }

  async function handleDeletePasskey(credentialID: string) {
    setPasskeyListError(null);
    setPasskeyMessage(null);
    try {
      const res = await fetch(`/api/passkeys?id=${encodeURIComponent(credentialID)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setPasskeyListError(data.error ?? 'Failed to remove passkey.');
        return;
      }
      setPasskeyMessage('Passkey removed.');
      await loadPasskeys();
    } catch {
      setPasskeyListError('Network error while removing passkey.');
    }
  }

  async function handleStartMfaSetup() {
    clearMfaError();
    setLocalMfaError(null);
    setMfaMessage(null);
    try {
      const data = await setupMfa();
      setSetupData(data);
      setTotpCode('');
    } catch {
      // Error surfaced via mfaError
    }
  }

  async function handleEnableMfa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!setupData) return;
    clearMfaError();
    setLocalMfaError(null);
    setMfaMessage(null);

    const trimmed = totpCode.trim();
    if (!trimmed) {
      setLocalMfaError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    try {
      await enableMfa(setupData.secret, trimmed);
      setSetupData(null);
      setTotpCode('');
      setMfaMessage('Two-factor authentication (TOTP) is now enabled.');
      await refresh();
    } catch {
      // Error surfaced via mfaError
    }
  }

  async function handleDisableMfa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearMfaError();
    setLocalMfaError(null);
    setMfaMessage(null);

    const trimmed = disableCode.trim();
    if (!trimmed) {
      setLocalMfaError('Enter your current 6-digit authenticator code to disable MFA.');
      return;
    }

    try {
      await disableMfa(trimmed);
      setDisableCode('');
      setMfaMessage('Two-factor authentication has been disabled.');
      await refresh();
    } catch {
      // Error surfaced via mfaError
    }
  }

  const displayedMfaError = localMfaError ?? mfaError;
  const displayedPasskeyError = passkeyError ?? passkeyListError;

  return (
    <section className="card" aria-labelledby="security-heading">
      <h2 id="security-heading">Security settings</h2>
      <p className="subtitle">Manage passkeys (WebAuthn) and TOTP two-factor authentication.</p>

      <div style={{ marginBottom: '1.5rem' }}>
        <div className="card-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Passkeys (WebAuthn)</h3>
            <p className="form-hint" style={{ margin: '0.25rem 0 0' }}>
              Sign in with biometrics, device PIN, or a hardware security key.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={passkeyLoading}
            onClick={() => void handleRegisterPasskey()}
          >
            {passkeyLoading ? 'Registering…' : 'Register a passkey'}
          </button>
        </div>

        {passkeyMessage ? (
          <div className="alert alert-success" role="status">
            {passkeyMessage}
          </div>
        ) : null}

        {displayedPasskeyError ? (
          <div className="alert alert-error" role="alert">
            {displayedPasskeyError}
          </div>
        ) : null}

        {passkeysLoading ? (
          <p className="form-hint" role="status">
            Loading registered passkeys…
          </p>
        ) : passkeys.length === 0 ? (
          <p className="form-hint">No passkeys registered yet.</p>
        ) : (
          <ul className="session-list">
            {passkeys.map((pk) => (
              <li key={pk.credentialID} className="session-item">
                <div>
                  <div>
                    <strong>Passkey {pk.credentialID.slice(0, 10)}…</strong>{' '}
                    <span className="badge">{pk.credentialDeviceType}</span>{' '}
                    {pk.credentialBackedUp ? <span className="badge badge-success">Synced</span> : null}
                  </div>
                  <div className="form-hint">
                    Added {new Date(pk.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleDeletePasskey(pk.credentialID)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.25rem' }}>
        <div className="card-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              Two-factor authentication (TOTP){' '}
              <span className={mfaEnabled ? 'badge badge-success' : 'badge'}>
                {mfaEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </h3>
            <p className="form-hint" style={{ margin: '0.25rem 0 0' }}>
              Protect password logins with a 6-digit authenticator app code.
            </p>
          </div>
          {!mfaEnabled && !setupData ? (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={mfaLoading}
              onClick={() => void handleStartMfaSetup()}
            >
              {mfaLoading ? 'Preparing…' : 'Enable TOTP MFA'}
            </button>
          ) : null}
        </div>

        {mfaMessage ? (
          <div className="alert alert-success" role="status">
            {mfaMessage}
          </div>
        ) : null}

        {displayedMfaError ? (
          <div className="alert alert-error" role="alert">
            {displayedMfaError}
          </div>
        ) : null}

        {setupData ? (
          <form onSubmit={handleEnableMfa} noValidate>
            <div className="qr-panel">
              {setupData.qrCodeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={setupData.qrCodeUrl}
                  alt="Scan this QR code with your authenticator app"
                  className="qr-image"
                />
              ) : null}
              <div style={{ flex: 1, minWidth: '200px' }}>
                <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>
                  Scan with your authenticator app or enter this secret key:
                </p>
                <code className="code-chip">{setupData.secret}</code>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="mfa-setup-code" className="form-label">
                Verification code
              </label>
              <input
                id="mfa-setup-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="form-input"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                required
              />
            </div>

            <div className="cta-row">
              <button type="submit" className="btn btn-primary" disabled={mfaLoading}>
                {mfaLoading ? 'Enabling…' : 'Confirm & enable MFA'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSetupData(null);
                  setTotpCode('');
                  clearMfaError();
                  setLocalMfaError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {mfaEnabled ? (
          <form onSubmit={handleDisableMfa} noValidate>
            <div className="form-group">
              <label htmlFor="mfa-disable-code" className="form-label">
                Current authenticator code to disable MFA
              </label>
              <input
                id="mfa-disable-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="form-input"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder="123456"
                required
              />
            </div>
            <button type="submit" className="btn btn-danger" disabled={mfaLoading}>
              {mfaLoading ? 'Disabling…' : 'Disable MFA'}
            </button>
          </form>
        ) : null}
      </div>
    </section>
  );
}
