'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { useResetPassword } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Alert, Skeleton } from '@/components/ui/states';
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
      // Hook sets `error` state
    }
  }

  const displayedError = localError ?? error;

  return (
    <Card aria-labelledby="reset-heading">
      <CardHeader className="pb-3">
        <div className="space-y-1">
          <h1 id="reset-heading" className="text-xl font-semibold tracking-tight text-foreground">
            Choose a new password
          </h1>
          <CardDescription>
            {email ? `Resetting password for ${email}.` : 'Enter your new password below.'}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {missingParams ? (
          <Alert variant="error">
            This password reset link is incomplete or invalid. Please request a new reset link.
          </Alert>
        ) : success ? (
          <div className="space-y-4">
            <Alert variant="success">
              Your password has been updated and all previous sessions have been revoked.
            </Alert>
            <Link href="/login" className={buttonClasses({ variant: 'primary', className: 'w-full' })}>
              Sign in with new password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-labelledby="reset-heading" className="space-y-4" noValidate>
            {displayedError ? <Alert variant="error">{displayedError}</Alert> : null}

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

            <Button type="submit" className="w-full" loading={isLoading}>
              {isLoading ? 'Updating password…' : 'Update password'}
            </Button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
          <Link href="/forgot-password" className="hover:text-foreground">
            Request a new reset link
          </Link>
          <Link href="/login" className="font-medium text-accent-text hover:underline">
            Back to sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <Card>
            <CardHeader>
              <CardDescription>Loading reset form…</CardDescription>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
