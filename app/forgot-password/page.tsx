'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { useForgotPassword } from '@custom-auth/react';
import { AuthShell } from '@/components/AuthShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Alert } from '@/components/ui/states';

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
      // Hook sets `error` state
    }
  }

  const displayedError = localError ?? error;

  return (
    <AuthShell>
      <Card aria-labelledby="forgot-heading">
        <CardHeader className="pb-3">
          <div className="space-y-1">
            <h1 id="forgot-heading" className="text-xl font-semibold tracking-tight text-foreground">
              Reset your password
            </h1>
            <CardDescription>
              Enter your email address and we will send a password reset link if an account exists.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {sent ? (
            <Alert variant="success">
              If an account exists for <strong>{email.trim()}</strong>, a password reset link has
              been sent to your inbox.
            </Alert>
          ) : (
            <form onSubmit={handleSubmit} aria-labelledby="forgot-heading" className="space-y-4" noValidate>
              {displayedError ? <Alert variant="error">{displayedError}</Alert> : null}

              <div className="space-y-1.5">
                <Label htmlFor="forgot-email">Email address</Label>
                <Input
                  ref={emailRef}
                  id="forgot-email"
                  name="email"
                  type="email"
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
                  placeholder="you@company.com"
                  required
                />
              </div>

              <Button type="submit" className="w-full" loading={isLoading}>
                {isLoading ? 'Sending reset link…' : 'Send reset link'}
              </Button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
            {sent ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  reset();
                  setEmail('');
                }}
              >
                Send another reset link
              </Button>
            ) : (
              <span />
            )}
            <Link href="/login" className="font-medium text-accent-text hover:underline">
              Back to sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
