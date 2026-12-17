'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState, type FormEvent } from 'react';
import { useSignIn } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { sanitizeCallbackUrl } from '@/lib/validation';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeCallbackUrl(searchParams.get('callbackUrl'), '/dashboard');

  const { signIn, isLoading, error, clearError } = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setLocalError(null);
    clearError();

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
      setLocalError('MFA verification is required for this account.');
    }
  }

  const displayedError = localError ?? error;

  return (
    <section className="auth-card" aria-labelledby="login-heading">
      <h1 id="login-heading">Sign in</h1>
      <p className="subtitle">Access your account dashboard with your verified email.</p>

      <form onSubmit={handleSubmit} aria-labelledby="login-heading" noValidate>
        {displayedError ? (
          <div className="alert alert-error" role="alert">
            {displayedError}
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
              if (error) clearError();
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
            if (error) clearError();
          }}
          autoComplete="current-password"
          enterKeyHint="done"
          minLength={1}
        />

        <button type="submit" className="btn btn-primary" disabled={isLoading}>
          {isLoading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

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
