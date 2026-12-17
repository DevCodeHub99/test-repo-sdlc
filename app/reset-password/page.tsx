'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { useResetPassword } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const email = searchParams.get('email') ?? '';

  const { resetPassword, isLoading, error, success, clearError } =
    useResetPassword('/api/auth');

  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const missingParams = !token || !email;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading || missingParams) return;

    setLocalError(null);
    clearError();

    if (password.length < MIN_PASSWORD_LENGTH) {
      setLocalError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      document.getElementById('reset-password')?.focus();
      return;
    }

    try {
      await resetPassword(token, email, password);
    } catch {
      // Hook sets `error` state.
    }
  }

  const displayedError = localError ?? error;

  return (
    <section className="auth-card" aria-labelledby="reset-heading">
      <h1 id="reset-heading">Choose a new password</h1>
      <p className="subtitle">
        {email ? `Resetting password for ${email}.` : 'Enter your new password below.'}
      </p>

      {missingParams ? (
        <div className="alert alert-error" role="alert">
          This password reset link is incomplete or invalid. Please request a new reset link.
        </div>
      ) : success ? (
        <>
          <div className="alert alert-success" role="status">
            Your password has been updated and all previous sessions have been revoked.
          </div>
          <Link href="/login" className="btn btn-primary">
            Sign in with new password
          </Link>
        </>
      ) : (
        <form onSubmit={handleSubmit} aria-labelledby="reset-heading" noValidate>
          {displayedError ? (
            <div className="alert alert-error" role="alert">
              {displayedError}
            </div>
          ) : null}

          <PasswordField
            id="reset-password"
            name="password"
            label="New password"
            value={password}
            onChange={(next) => {
              setPassword(next);
              if (localError) setLocalError(null);
              if (error) clearError();
            }}
            autoComplete="new-password"
            enterKeyHint="done"
            hint={`Minimum ${MIN_PASSWORD_LENGTH} characters.`}
          />

          <button type="submit" className="btn btn-primary" disabled={isLoading}>
            {isLoading ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      )}

      <div className="auth-footer">
        <Link href="/forgot-password">Request a new reset link</Link>
        <Link href="/login">Back to sign in</Link>
      </div>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <section className="auth-card">
            <h1>Choose a new password</h1>
            <p className="subtitle">Loading reset form…</p>
          </section>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
