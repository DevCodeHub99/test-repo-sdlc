'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { useForgotPassword } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';

export default function ForgotPasswordPage() {
  const { requestReset, isLoading, error, sent, clearError, reset } =
    useForgotPassword('/api/auth');
  const [email, setEmail] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setLocalError(null);
    clearError();

    const trimmed = email.trim();
    if (!trimmed) {
      setLocalError('Please enter your email address.');
      emailRef.current?.focus();
      return;
    }

    try {
      await requestReset(trimmed);
    } catch {
      // Hook sets `error` state; no unhandled rejection needed.
    }
  }

  const displayedError = localError ?? error;

  return (
    <AuthShell>
      <section className="auth-card" aria-labelledby="forgot-heading">
        <h1 id="forgot-heading">Reset your password</h1>
        <p className="subtitle">
          Enter your email address and we will log a password reset link to the server console.
        </p>

        {sent ? (
          <div className="alert alert-success" role="status">
            If an account exists for <strong>{email.trim()}</strong>, a password reset link has
            been logged to the server console.
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-labelledby="forgot-heading" noValidate>
            {displayedError ? (
              <div className="alert alert-error" role="alert">
                {displayedError}
              </div>
            ) : null}

            <div className="form-group">
              <label htmlFor="forgot-email" className="form-label">
                Email address
              </label>
              <input
                ref={emailRef}
                id="forgot-email"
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
                enterKeyHint="done"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={isLoading}>
              {isLoading ? 'Sending reset link…' : 'Send reset link'}
            </button>
          </form>
        )}

        <div className="auth-footer">
          {sent ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                reset();
                setEmail('');
              }}
            >
              Send another reset link
            </button>
          ) : null}
          <Link href="/login">Back to sign in</Link>
        </div>
      </section>
    </AuthShell>
  );
}
