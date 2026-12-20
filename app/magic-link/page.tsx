'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useAuth } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Alert, Skeleton } from '@/components/ui/states';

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
    <Card aria-labelledby="magic-link-heading">
      <CardHeader className="pb-3">
        <div className="space-y-1">
          <h1 id="magic-link-heading" className="text-xl font-semibold tracking-tight text-foreground">
            Magic link sign in
          </h1>
          <CardDescription>
            Confirming your one-time sign-in link.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {state === 'loading' ? (
          <div className="space-y-3" role="status">
            <p className="text-sm text-muted">{message}</p>
            <Skeleton className="h-10 w-full" />
          </div>
        ) : null}

        {state === 'success' ? (
          <>
            <Alert variant="success">{message}</Alert>
            <Link href="/dashboard" className={buttonClasses({ variant: 'primary', className: 'w-full' })}>
              Continue to dashboard
            </Link>
          </>
        ) : null}

        {state === 'error' ? (
          <>
            <Alert variant="error">{message}</Alert>
            <div className="flex flex-wrap gap-2">
              {hasParams ? (
                <Button type="button" variant="secondary" onClick={handleRetry}>
                  Retry verification
                </Button>
              ) : null}
              <Link href="/login" className={buttonClasses({ variant: 'primary' })}>
                Back to sign in
              </Link>
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function MagicLinkPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <Card>
            <CardHeader>
              <CardDescription>Loading sign-in verification…</CardDescription>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        }
      >
        <MagicLinkContent />
      </Suspense>
    </AuthShell>
  );
}
