'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Fingerprint, KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth, useMfa, usePasskeys, type MfaSetupResponse } from '@custom-auth/react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/input';
import { OtpInput } from '@/components/ui/otp-input';
import { Alert, EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';

interface PasskeyItem {
  credentialID: string;
  credentialDeviceType: string;
  credentialBackedUp: boolean;
  transports: string | null;
  createdAt: string;
}

export function SecuritySettingsCard({ mfaEnabled }: { mfaEnabled?: boolean }) {
  const { user, refresh } = useAuth();
  const { toast } = useToast();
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
  const [pendingDeletePasskey, setPendingDeletePasskey] = useState<PasskeyItem | null>(null);
  const [deletingPasskey, setDeletingPasskey] = useState(false);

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
      toast({ title: 'Passkey registered', variant: 'success' });
      await loadPasskeys();
    } catch {
      // Error surfaced via passkeyError
    }
  }

  async function confirmDeletePasskey() {
    if (!pendingDeletePasskey) return;
    setDeletingPasskey(true);
    setPasskeyListError(null);
    setPasskeyMessage(null);
    try {
      const res = await fetch(
        `/api/passkeys?id=${encodeURIComponent(pendingDeletePasskey.credentialID)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        }
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setPasskeyListError(data.error ?? 'Failed to remove passkey.');
        return;
      }
      setPasskeyMessage('Passkey removed.');
      toast({ title: 'Passkey removed', variant: 'info' });
      setPendingDeletePasskey(null);
      await loadPasskeys();
    } catch {
      setPasskeyListError('Network error while removing passkey.');
    } finally {
      setDeletingPasskey(false);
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
    if (trimmed.length !== 6) {
      setLocalMfaError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    try {
      await enableMfa(setupData.secret, trimmed);
      setSetupData(null);
      setTotpCode('');
      setMfaMessage('Two-factor authentication (TOTP) is now enabled.');
      toast({ title: 'TOTP MFA enabled', variant: 'success' });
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
    if (trimmed.length !== 6) {
      setLocalMfaError('Enter your current 6-digit authenticator code to disable MFA.');
      return;
    }

    try {
      await disableMfa(trimmed);
      setDisableCode('');
      setMfaMessage('Two-factor authentication has been disabled.');
      toast({ title: 'TOTP MFA disabled', variant: 'info' });
      await refresh();
    } catch {
      // Error surfaced via mfaError
    }
  }

  const displayedMfaError = localMfaError ?? mfaError;
  const displayedPasskeyError = passkeyError ?? passkeyListError;

  return (
    <div className="space-y-6">
      {/* Passkeys */}
      <Card aria-labelledby="passkeys-heading">
        <CardHeader>
          <div className="space-y-1">
            <CardTitle id="passkeys-heading" className="flex items-center gap-2">
              <Fingerprint className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Passkeys (WebAuthn)</span>
            </CardTitle>
            <CardDescription>
              Sign in with device biometrics, PIN, or a hardware security key.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={passkeyLoading}
            onClick={() => void handleRegisterPasskey()}
          >
            {passkeyLoading ? 'Registering…' : 'Register a passkey'}
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {passkeyMessage ? <Alert variant="success">{passkeyMessage}</Alert> : null}

          {displayedPasskeyError ? (
            <ErrorState
              title="Passkey issue"
              message={displayedPasskeyError}
              onRetry={() => void loadPasskeys()}
            />
          ) : null}

          {passkeysLoading ? (
            <div className="space-y-2.5" role="status" aria-label="Loading passkeys">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : passkeys.length === 0 ? (
            <EmptyState
              icon={<Fingerprint className="h-5 w-5" aria-hidden="true" />}
              title="No passkeys registered"
              description="Add a passkey on this device for faster, phishing-resistant sign-in."
            />
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {passkeys.map((pk) => (
                <li
                  key={pk.credentialID}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-foreground">
                        {pk.credentialID.slice(0, 12)}…
                      </span>
                      <Badge>{pk.credentialDeviceType}</Badge>
                      {pk.credentialBackedUp ? <Badge variant="success">Synced</Badge> : null}
                    </div>
                    <p className="text-xs text-muted">
                      Added {new Date(pk.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setPendingDeletePasskey(pk)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* TOTP MFA */}
      <Card aria-labelledby="totp-heading">
        <CardHeader>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle id="totp-heading" className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Two-factor authentication (TOTP)</span>
              </CardTitle>
              <Badge variant={mfaEnabled ? 'success' : 'default'}>
                {mfaEnabled ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>
            <CardDescription>
              Protect password logins with a 6-digit code from an authenticator app.
            </CardDescription>
          </div>
          {!mfaEnabled && !setupData ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={mfaLoading}
              onClick={() => void handleStartMfaSetup()}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {mfaLoading ? 'Preparing…' : 'Enable TOTP MFA'}
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-4">
          {mfaMessage ? <Alert variant="success">{mfaMessage}</Alert> : null}
          {displayedMfaError ? <Alert variant="error">{displayedMfaError}</Alert> : null}

          {setupData ? (
            <form onSubmit={handleEnableMfa} className="space-y-5" noValidate>
              <div className="grid grid-cols-1 gap-5 rounded-lg border border-border bg-surface-muted/40 p-4 sm:grid-cols-[auto_1fr] sm:items-center">
                {setupData.qrCodeUrl ? (
                  <div className="flex justify-center rounded-lg border border-border bg-white p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={setupData.qrCodeUrl}
                      alt="Scan this QR code inside your authenticator app"
                      className="h-36 w-36 object-contain"
                    />
                  </div>
                ) : null}

                <div className="min-w-0 space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      Scan inside your authenticator app
                    </p>
                    <p className="text-xs leading-relaxed text-muted">
                      Open Google Authenticator, Microsoft Authenticator, Authy, or 1Password to scan the QR code, or enter this setup key manually:
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-foreground break-all">
                      {setupData.secret}
                    </code>
                    <CopyButton value={setupData.secret} label="Copy key" />
                    {setupData.otpauthUrl?.startsWith('otpauth://') ? (
                      <a
                        href={setupData.otpauthUrl}
                        className={buttonClasses({ variant: 'outline', size: 'sm' })}
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        Open in app
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mfa-setup-code">Verification code</Label>
                <OtpInput
                  id="mfa-setup-code"
                  value={totpCode}
                  onChange={(next) => {
                    setTotpCode(next);
                    if (localMfaError) setLocalMfaError(null);
                  }}
                  disabled={mfaLoading}
                  hasError={Boolean(displayedMfaError)}
                  ariaLabel="6-digit authenticator verification code"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={mfaLoading}>
                  {mfaLoading ? 'Enabling…' : 'Confirm & enable MFA'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={mfaLoading}
                  onClick={() => {
                    setSetupData(null);
                    setTotpCode('');
                    clearMfaError();
                    setLocalMfaError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          {mfaEnabled ? (
            <form onSubmit={handleDisableMfa} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="mfa-disable-code">
                  Current authenticator code to disable MFA
                </Label>
                <OtpInput
                  id="mfa-disable-code"
                  value={disableCode}
                  onChange={(next) => {
                    setDisableCode(next);
                    if (localMfaError) setLocalMfaError(null);
                  }}
                  disabled={mfaLoading}
                  hasError={Boolean(displayedMfaError)}
                  ariaLabel="6-digit authenticator code to disable MFA"
                />
              </div>
              <Button type="submit" variant="danger" loading={mfaLoading}>
                {mfaLoading ? 'Disabling…' : 'Disable MFA'}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDeletePasskey)}
        onOpenChange={(open) => {
          if (!open) setPendingDeletePasskey(null);
        }}
        title="Remove passkey?"
        description="You will no longer be able to sign in with this passkey unless you register it again."
        confirmLabel="Remove passkey"
        loading={deletingPasskey}
        onConfirm={confirmDeletePasskey}
      />
    </div>
  );
}
