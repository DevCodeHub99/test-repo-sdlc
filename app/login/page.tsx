'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  useMagicLink,
  useMfa,
  useOtp,
  usePasskeys,
  useSignIn,
} from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { sanitizeCallbackUrl } from '@/lib/validation';

type LoginTab = 'password' | 'magic-link' | 'otp';

const TABS: Array<{ id: LoginTab; label: string }> = [
  { id: 'password', label: 'Password' },
  { id: 'magic-link', label: 'Magic link' },
  { id: 'otp', label: 'Email code' },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeCallbackUrl(searchParams.get('callbackUrl'), '/dashboard');

  const { signIn, isLoading: signInLoading, error: signInError, clearError: clearSignInError } = useSignIn();
  const { verifyMfa, isLoading: mfaLoading, error: mfaError, clearError: clearMfaError } = useMfa();
  const { loginWithPasskey, isLoading: passkeyLoading, error: passkeyError, clearError: clearPasskeyError } = usePasskeys();
  const {
    requestMagicLink,
    isLoading: magicLoading,
    error: magicError,
    sent: magicSent,
    clearError: clearMagicError,
    reset: resetMagicLink,
  } = useMagicLink();
  const {
    requestOtp,
    verifyOtp,
    isLoading: otpLoading,
    error: otpError,
    sent: otpSent,
    clearError: clearOtpError,
    reset: resetOtp,
  } = useOtp();

  const [activeTab, setActiveTab] = useState<LoginTab>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  function clearAllErrors() {
    setLocalError(null);
    clearSignInError();
    clearMfaError();
    clearPasskeyError();
    clearMagicError();
    clearOtpError();
  }

  function handleTabChange(nextTab: LoginTab) {
    setActiveTab(nextTab);
    clearAllErrors();
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIndex =
      e.key === 'ArrowRight'
        ? (index + 1) % TABS.length
        : (index - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex];
    handleTabChange(nextTab.id);
    document.getElementById(`tab-${nextTab.id}`)?.focus();
  }

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (signInLoading) return;

    clearAllErrors();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalError('Email address and password are required.');
      if (!trimmedEmail) {
        emailRef.current?.focus();
      } else {
        document.getElementById('login-password')?.focus();
      }
      return;
    }

    const result = await signIn(trimmedEmail, password);
    if (result.ok) {
      router.push(callbackUrl);
      router.refresh();
      return;
    }

    if ('mfaRequired' in result && result.mfaRequired) {
      setMfaToken(result.tempToken);
      setMfaCode('');
    }
  }

  async function handleMfaSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!mfaToken || mfaLoading) return;
    clearAllErrors();

    const trimmedCode = mfaCode.trim();
    if (!trimmedCode) {
      setLocalError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    try {
      await verifyMfa(mfaToken, trimmedCode);
      router.push(callbackUrl);
      router.refresh();
    } catch {
      // Surfaced via mfaError
    }
  }

  async function handlePasskeyLogin() {
    if (passkeyLoading) return;
    clearAllErrors();
    if (typeof window === 'undefined' || typeof PublicKeyCredential === 'undefined') {
      setLocalError('Passkeys are not supported in this browser.');
      return;
    }

    try {
      const trimmedEmail = email.trim();
      await loginWithPasskey(trimmedEmail || undefined);
      router.push(callbackUrl);
      router.refresh();
    } catch {
      // Surfaced via passkeyError
    }
  }

  async function handleMagicLinkSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (magicLoading) return;
    clearAllErrors();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('Email address is required.');
      return;
    }

    try {
      const magicCallback = `${window.location.origin}/magic-link`;
      await requestMagicLink(trimmedEmail, magicCallback);
    } catch {
      // Surfaced via magicError
    }
  }

  async function handleOtpRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (otpLoading) return;
    clearAllErrors();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('Email address is required.');
      return;
    }

    try {
      await requestOtp(trimmedEmail);
    } catch {
      // Surfaced via otpError
    }
  }

  async function handleOtpVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (otpLoading) return;
    clearAllErrors();

    const trimmedEmail = email.trim();
    const trimmedCode = otpCode.trim();
    if (!trimmedEmail || !trimmedCode) {
      setLocalError('Enter your email and the 6-digit verification code.');
      return;
    }

    try {
      await verifyOtp(trimmedEmail, trimmedCode);
      router.push(callbackUrl);
      router.refresh();
    } catch {
      // Surfaced via otpError
    }
  }

  if (mfaToken) {
    const displayedMfaError = localError ?? mfaError;
    return (
      <section className="auth-card" aria-labelledby="mfa-heading">
        <h1 id="mfa-heading">Two-factor verification</h1>
        <p className="subtitle">
          Enter the 6-digit code from your authenticator app to finish signing in.
        </p>

        <form onSubmit={handleMfaSubmit} noValidate>
          {displayedMfaError ? (
            <div className="alert alert-error" role="alert">
              {displayedMfaError}
            </div>
          ) : null}

          <div className="form-group">
            <label htmlFor="mfa-code" className="form-label">
              Authenticator code
            </label>
            <input
              id="mfa-code"
              name="totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="form-input"
              value={mfaCode}
              onChange={(e) => {
                setMfaCode(e.target.value);
                if (localError) setLocalError(null);
                if (mfaError) clearMfaError();
              }}
              placeholder="123456"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={mfaLoading}>
            {mfaLoading ? 'Verifying…' : 'Verify & sign in'}
          </button>
        </form>

        <div className="auth-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setMfaToken(null);
              setMfaCode('');
              clearAllErrors();
            }}
          >
            Back to sign in
          </button>
        </div>
      </section>
    );
  }

  const displayedPasswordError = localError ?? signInError ?? passkeyError;
  const displayedMagicError = localError ?? magicError;
  const displayedOtpError = localError ?? otpError;

  return (
    <section className="auth-card" aria-labelledby="login-heading">
      <h1 id="login-heading">Sign in</h1>
      <p className="subtitle">
        Choose password, passkey, magic link, or a one-time email code.
      </p>

      <div className="tablist" role="tablist" aria-label="Sign-in methods">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === tab.id}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => handleTabChange(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-password"
        hidden={activeTab !== 'password'}
      >
        <form onSubmit={handlePasswordSubmit} aria-labelledby="login-heading" noValidate>
          {displayedPasswordError && activeTab === 'password' ? (
            <div className="alert alert-error" role="alert">
              {displayedPasswordError}
            </div>
          ) : null}

          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email address
            </label>
            <input
              ref={emailRef}
              id="login-email"
              name="email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (localError) setLocalError(null);
                if (signInError) clearSignInError();
              }}
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              required
            />
          </div>

          <PasswordField
            id="login-password"
            name="password"
            label="Password"
            value={password}
            onChange={(next) => {
              setPassword(next);
              if (localError) setLocalError(null);
              if (signInError) clearSignInError();
            }}
            autoComplete="current-password"
            enterKeyHint="done"
            minLength={1}
          />

          <button type="submit" className="btn btn-primary" disabled={signInLoading}>
            {signInLoading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="divider-row" aria-hidden="true">
          or
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ width: '100%' }}
          disabled={passkeyLoading}
          onClick={() => void handlePasskeyLogin()}
        >
          {passkeyLoading ? 'Waiting for passkey…' : 'Sign in with a passkey'}
        </button>
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-magic-link"
        hidden={activeTab !== 'magic-link'}
      >
        {magicSent ? (
          <div className="alert alert-success" role="status">
            Magic link sent to <strong>{email.trim()}</strong>. Check your inbox to sign in.
          </div>
        ) : null}

        <form onSubmit={handleMagicLinkSubmit} noValidate>
          {displayedMagicError && activeTab === 'magic-link' ? (
            <div className="alert alert-error" role="alert">
              {displayedMagicError}
            </div>
          ) : null}

          <div className="form-group">
            <label htmlFor="magic-email" className="form-label">
              Email address
            </label>
            <input
              id="magic-email"
              name="magicEmail"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (localError) setLocalError(null);
                if (magicError) clearMagicError();
                if (magicSent) resetMagicLink();
              }}
              autoComplete="email"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={magicLoading}>
            {magicLoading ? 'Sending link…' : 'Send magic link'}
          </button>
        </form>
      </div>

      <div
        role="tabpanel"
        aria-labelledby="tab-otp"
        hidden={activeTab !== 'otp'}
      >
        {displayedOtpError && activeTab === 'otp' ? (
          <div className="alert alert-error" role="alert">
            {displayedOtpError}
          </div>
        ) : null}

        {!otpSent ? (
          <form onSubmit={handleOtpRequest} noValidate>
            <div className="form-group">
              <label htmlFor="otp-email" className="form-label">
                Email address
              </label>
              <input
                id="otp-email"
                name="otpEmail"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (localError) setLocalError(null);
                  if (otpError) clearOtpError();
                }}
                autoComplete="email"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={otpLoading}>
              {otpLoading ? 'Sending code…' : 'Send 6-digit code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpVerify} noValidate>
            <div className="alert alert-success" role="status">
              We sent a 6-digit code to <strong>{email.trim()}</strong>.
            </div>

            <div className="form-group">
              <label htmlFor="otp-code" className="form-label">
                Verification code
              </label>
              <input
                id="otp-code"
                name="otpCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="form-input"
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value);
                  if (localError) setLocalError(null);
                  if (otpError) clearOtpError();
                }}
                placeholder="123456"
                required
              />
            </div>

            <div className="cta-row">
              <button type="submit" className="btn btn-primary" disabled={otpLoading}>
                {otpLoading ? 'Verifying…' : 'Verify & sign in'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={otpLoading}
                onClick={() => {
                  resetOtp();
                  setOtpCode('');
                }}
              >
                Change email
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="auth-footer">
        <Link href="/forgot-password">Forgot your password?</Link>
        <span>
          New here? <Link href="/register">Create an account</Link>
        </span>
      </div>
    </section>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <section className="auth-card">
            <h1>Sign in</h1>
            <p className="subtitle">Loading sign-in form…</p>
          </section>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
