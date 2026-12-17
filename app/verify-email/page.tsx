'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { AuthShell } from '@/components/AuthShell';

type VerifyState = 'loading' | 'success' | 'error';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const email = searchParams.get('email') ?? '';

  const hasParams = Boolean(token && email);
  const [state, setState] = useState<VerifyState>(hasParams ? 'loading' : 'error');
  const [message, setMessage] = useState<string>(
    hasParams
      ? 'Verifying your email address…'
      : 'Verification link is missing required token or email parameters.'
  );

  const verifyEmailRequest = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const params = new URLSearchParams({ token, email });
    const res = await fetch(`/api/auth/verify-email?${params.toString()}`, {
      method: 'GET',
      credentials: 'include',
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };

    if (!res.ok) {
      return {
        ok: false,
        message: data.error ?? 'Verification link is invalid or has expired.',
      };
    }

    return {
      ok: true,
      message: 'Your email address has been verified. You can now sign in.',
    };
  }, [token, email]);

  const handleRetry = useCallback(() => {
    if (!hasParams) return;
    setState('loading');
    setMessage('Verifying your email address…');
    verifyEmailRequest()
      .then((result) => {
        setState(result.ok ? 'success' : 'error');
        setMessage(result.message);
      })
      .catch(() => {
        setState('error');
        setMessage('Network error while verifying your email. Please retry.');
      });
  }, [hasParams, verifyEmailRequest]);

  useEffect(() => {
    if (!hasParams) return;
    let cancelled = false;
    verifyEmailRequest()
      .then((result) => {
        if (!cancelled) {
          setState(result.ok ? 'success' : 'error');
          setMessage(result.message);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState('error');
          setMessage('Network error while verifying your email. Please retry.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hasParams, verifyEmailRequest]);

  return (
    <section className="auth-card" aria-labelledby="verify-heading">
      <h1 id="verify-heading">Email verification</h1>
      {state === 'loading' ? (
        <p className="subtitle" role="status">
          {message}
        </p>
      ) : null}

      {state === 'success' ? (
        <>
          <div className="alert alert-success" role="status">
            {message}
          </div>
          <Link href="/login" className="btn btn-primary">
            Continue to sign in
          </Link>
        </>
      ) : null}

      {state === 'error' ? (
        <>
          <div className="alert alert-error" role="alert">
            {message}
          </div>
          <div className="cta-row">
            {token && email ? (
              <button type="button" className="btn btn-secondary" onClick={handleRetry}>
                Retry verification
              </button>
            ) : null}
            <Link href="/register" className="btn btn-secondary">
              Back to register
            </Link>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <section className="auth-card">
            <h1>Email verification</h1>
            <p className="subtitle">Loading verification details…</p>
          </section>
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </AuthShell>
  );
}
