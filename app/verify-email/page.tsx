'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { AuthShell } from '@/components/AuthShell';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Alert, Skeleton } from '@/components/ui/states';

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
    <Card aria-labelledby="verify-heading">
      <CardHeader className="pb-3">
        <div className="space-y-1">
          <h1 id="verify-heading" className="text-xl font-semibold tracking-tight text-foreground">
            Email verification
          </h1>
          <CardDescription>
            Confirming your account email address.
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
            <Link href="/login" className={buttonClasses({ variant: 'primary', className: 'w-full' })}>
              Continue to sign in
            </Link>
          </>
        ) : null}

        {state === 'error' ? (
          <>
            <Alert variant="error">{message}</Alert>
            <div className="flex flex-wrap gap-2">
              {token && email ? (
                <Button type="button" variant="secondary" onClick={handleRetry}>
                  Retry verification
                </Button>
              ) : null}
              <Link href="/register" className={buttonClasses({ variant: 'secondary' })}>
                Back to register
              </Link>
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <Card>
            <CardHeader>
              <CardDescription>Loading verification details…</CardDescription>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </AuthShell>
  );
}
