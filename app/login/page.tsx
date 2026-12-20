'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Fingerprint, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import {
  useMagicLink,
  useMfa,
  useOtp,
  usePasskeys,
  useSignIn,
} from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { OtpInput } from '@/components/ui/otp-input';
import { Alert, Skeleton } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sanitizeCallbackUrl } from '@/lib/validation';

type LoginTab = 'password' | 'magic-link' | 'otp';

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

  function handleTabChange(nextTab: string) {
    setActiveTab(nextTab as LoginTab);
    clearAllErrors();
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
    if (trimmedCode.length !== 6) {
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
      setLocalError('Passkeys are not supported in this browser. Use password, magic link, or email code instead.');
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
    if (!trimmedEmail || trimmedCode.length !== 6) {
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
      <Card aria-labelledby="mfa-heading">
        <CardHeader className="pb-2">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-text">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Two-factor verification</span>
            </div>
            <h1 id="mfa-heading" className="text-xl font-semibold tracking-tight text-foreground">
              Enter authenticator code
            </h1>
            <CardDescription>
              Open your authenticator app and enter the 6-digit code for your account.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          <form onSubmit={handleMfaSubmit} className="space-y-4" noValidate>
            {displayedMfaError ? <Alert variant="error">{displayedMfaError}</Alert> : null}

            <div className="space-y-2">
              <Label htmlFor="mfa-code">Authenticator code</Label>
              <OtpInput
                id="mfa-code"
                value={mfaCode}
                onChange={(next) => {
                  setMfaCode(next);
                  if (localError) setLocalError(null);
                  if (mfaError) clearMfaError();
                }}
                disabled={mfaLoading}
                hasError={Boolean(displayedMfaError)}
                ariaLabel="6-digit authenticator code"
              />
            </div>

            <Button type="submit" className="w-full" loading={mfaLoading}>
              {mfaLoading ? 'Verifying…' : 'Verify & sign in'}
            </Button>
          </form>

          <div className="border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMfaToken(null);
                setMfaCode('');
                clearAllErrors();
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to sign in
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const displayedPasswordError = localError ?? signInError ?? passkeyError;
  const displayedMagicError = localError ?? magicError;
  const displayedOtpError = localError ?? otpError;

  return (
    <Card aria-labelledby="login-heading">
      <CardHeader className="pb-3">
        <div className="space-y-1">
          <h1 id="login-heading" className="text-xl font-semibold tracking-tight text-foreground">
            Sign in
          </h1>
          <CardDescription>
            Choose password, passkey, magic link, or a 6-digit email code.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList aria-label="Sign-in methods">
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="magic-link">Magic link</TabsTrigger>
            <TabsTrigger value="otp">Email code</TabsTrigger>
          </TabsList>

          <TabsContent value="password" className="space-y-4">
            <form onSubmit={handlePasswordSubmit} aria-labelledby="login-heading" className="space-y-4" noValidate>
              {displayedPasswordError && activeTab === 'password' ? (
                <Alert variant="error">{displayedPasswordError}</Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email address</Label>
                <Input
                  ref={emailRef}
                  id="login-email"
                  name="email"
                  type="email"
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
                  placeholder="you@company.com"
                  required
                />
              </div>

              <div className="space-y-1.5">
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
                />
                <div className="flex justify-end">
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-accent-text hover:underline"
                  >
                    Forgot your password?
                  </Link>
                </div>
              </div>

              <Button type="submit" className="w-full" loading={signInLoading}>
                {signInLoading ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>

            <div className="relative flex items-center py-1" aria-hidden="true">
              <div className="flex-grow border-t border-border" />
              <span className="mx-3 shrink text-xs uppercase tracking-wider text-subtle">or</span>
              <div className="flex-grow border-t border-border" />
            </div>

            <div className="space-y-2">
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                loading={passkeyLoading}
                onClick={() => void handlePasskeyLogin()}
              >
                <Fingerprint className="h-4 w-4" aria-hidden="true" />
                {passkeyLoading ? 'Waiting for passkey…' : 'Sign in with a passkey'}
              </Button>
              <p className="text-center text-xs text-subtle">
                Uses your device biometrics, PIN, or security key—no password required.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="magic-link" className="space-y-4">
            {magicSent ? (
              <Alert variant="success">
                Magic link sent to <strong>{email.trim()}</strong>. Check your inbox and open the link on this device to sign in.
              </Alert>
            ) : null}

            <form onSubmit={handleMagicLinkSubmit} className="space-y-4" noValidate>
              {displayedMagicError && activeTab === 'magic-link' ? (
                <Alert variant="error">{displayedMagicError}</Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="magic-email">Email address</Label>
                <Input
                  id="magic-email"
                  name="magicEmail"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (localError) setLocalError(null);
                    if (magicError) clearMagicError();
                    if (magicSent) resetMagicLink();
                  }}
                  autoComplete="email"
                  placeholder="you@company.com"
                  required
                />
              </div>

              <Button type="submit" className="w-full" loading={magicLoading}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                {magicLoading ? 'Sending link…' : magicSent ? 'Resend magic link' : 'Send magic link'}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="otp" className="space-y-4">
            {displayedOtpError && activeTab === 'otp' ? (
              <Alert variant="error">{displayedOtpError}</Alert>
            ) : null}

            {!otpSent ? (
              <form onSubmit={handleOtpRequest} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="otp-email">Email address</Label>
                  <Input
                    id="otp-email"
                    name="otpEmail"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (localError) setLocalError(null);
                      if (otpError) clearOtpError();
                    }}
                    autoComplete="email"
                    placeholder="you@company.com"
                    required
                  />
                </div>

                <Button type="submit" className="w-full" loading={otpLoading}>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  {otpLoading ? 'Sending code…' : 'Send 6-digit code'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleOtpVerify} className="space-y-4" noValidate>
                <Alert variant="success">
                  We sent a 6-digit code to <strong>{email.trim()}</strong>. You can paste the full code below.
                </Alert>

                <div className="space-y-2">
                  <Label htmlFor="otp-code">Verification code</Label>
                  <OtpInput
                    id="otp-code"
                    value={otpCode}
                    onChange={(next) => {
                      setOtpCode(next);
                      if (localError) setLocalError(null);
                      if (otpError) clearOtpError();
                    }}
                    disabled={otpLoading}
                    hasError={Boolean(displayedOtpError)}
                    ariaLabel="6-digit email verification code"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" className="flex-1" loading={otpLoading}>
                    {otpLoading ? 'Verifying…' : 'Verify & sign in'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={otpLoading}
                    onClick={() => {
                      resetOtp();
                      setOtpCode('');
                    }}
                  >
                    Change email
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>
        </Tabs>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
          <span>
            New here?{' '}
            <Link href="/register" className="font-medium text-accent-text hover:underline">
              Create an account
            </Link>
          </span>
          <Link href="/" className={buttonClasses({ variant: 'ghost', size: 'sm', className: 'h-auto px-1.5 py-0.5 text-xs' })}>
            Platform home
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <Card>
            <CardHeader>
              <CardTitle>Sign in</CardTitle>
              <CardDescription>Loading sign-in form…</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
