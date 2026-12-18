'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useAuth } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';

type MagicState = 'loading' | 'success' | 'error';

function MagicLinkContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();
  const token = searchParams.get('token') ?? '';
  const email = searchParams.get('email') ?? '';

  const hasParams = Boolean(token && email);
  const [state, setState] = useState<MagicState>(hasParams ? 'loading' : 'error');
  const [message, setMessage] = useState<string>(
    hasParams
      ? 'Verifying your magic sign-in link…'
      : 'Magic link is missing required token or email parameters.'
  );

  const verifyMagicLink = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const params = new URLSearchParams({ token, email });
    const res = await fetch(`/api/auth/magic-link/verify?${params.toString()}`, {
      method: 'GET',
      credentials: 'include',
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };

    if (!res.ok) {
      return {
        ok: false,
        message: data.error ?? 'Magic link is invalid or has expired.',
      };
    }

    await refresh();
    return {
      ok: true,
      message: 'Signed in via magic link. Redirecting to your dashboard…',
    };
  }, [token, email, refresh]);

  const handleRetry = useCallback(() => {
    if (!hasParams) return;
    setState('loading');
    setMessage('Verifying your magic sign-in link…');
    verifyMagicLink()
      .then((result) => {
        setState(result.ok ? 'success' : 'error');
        setMessage(result.message);
        if (result.ok) {
          router.push('/dashboard');
          router.refresh();
        }
      })
      .catch(() => {
        setState('error');
        setMessage('Network error while verifying magic link. Please retry.');
      });
  }, [hasParams, verifyMagicLink, router]);

  useEffect(() => {
    if (!hasParams) return;
    let cancelled = false;
    verifyMagicLink()
      .then((result) => {
        if (cancelled) return;
        setState(result.ok ? 'success' : 'error');
        setMessage(result.message);
        if (result.ok) {
          router.push('/dashboard');
          router.refresh();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState('error');
          setMessage('Network error while verifying magic link. Please retry.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hasParams, verifyMagicLink, router]);

  return (
    <section className="auth-card" aria-labelledby="magic-link-heading">
      <h1 id="magic-link-heading">Magic link sign in</h1>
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
          <Link href="/dashboard" className="btn btn-primary">
            Continue to dashboard
          </Link>
        </>
      ) : null}

      {state === 'error' ? (
        <>
          <div className="alert alert-error" role="alert">
            {message}
          </div>
          <div className="cta-row">
            {hasParams ? (
              <button type="button" className="btn btn-secondary" onClick={handleRetry}>
                Retry verification
              </button>
            ) : null}
            <Link href="/login" className="btn btn-secondary">
              Back to sign in
            </Link>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default function MagicLinkPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <section className="auth-card">
            <h1>Magic link sign in</h1>
            <p className="subtitle">Loading sign-in verification…</p>
          </section>
        }
      >
        <MagicLinkContent />
      </Suspense>
    </AuthShell>
  );
}
