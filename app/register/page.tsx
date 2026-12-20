'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { FieldError, Input, Label } from '@/components/ui/input';
import { Alert } from '@/components/ui/states';
import { MIN_PASSWORD_LENGTH, validateRegisterInput } from '@/lib/validation';

interface RegisterResponseBody {
  error?: string;
  fieldErrors?: Record<string, string>;
  requiresEmailVerification?: boolean;
}

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictStatus, setConflictStatus] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  function validateField(
    field: 'name' | 'email' | 'password',
    nextValues?: { name?: string; email?: string; password?: string }
  ) {
    const result = validateRegisterInput({
      name: nextValues?.name ?? name,
      email: nextValues?.email ?? email,
      password: nextValues?.password ?? password,
    });
    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (result.fieldErrors[field]) {
        updated[field] = result.fieldErrors[field];
      } else {
        delete updated[field];
      }
      return updated;
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError(null);
    setConflictStatus(false);

    const validation = validateRegisterInput({ name, email, password });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setTouched({ name: true, email: true, password: true });
      if (validation.fieldErrors.name) {
        nameRef.current?.focus();
      } else if (validation.fieldErrors.email) {
        emailRef.current?.focus();
      } else if (validation.fieldErrors.password) {
        document.getElementById('register-password')?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(name.trim() ? { name: name.trim() } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as RegisterResponseBody;

      if (!res.ok) {
        if (data.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
          setFieldErrors(data.fieldErrors);
        }
        setConflictStatus(res.status === 409);
        setFormError(data.error ?? 'Unable to create account. Please try again.');
        return;
      }

      setSubmittedEmail(email.trim());
    } catch {
      setFormError('Network error while creating your account. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const meetsLength = password.length >= MIN_PASSWORD_LENGTH;

  return (
    <AuthShell>
      <Card aria-labelledby="register-heading">
        <CardHeader className="pb-3">
          <div className="space-y-1">
            <h1 id="register-heading" className="text-xl font-semibold tracking-tight text-foreground">
              Create account
            </h1>
            <CardDescription>
              Register with your email and a password of at least {MIN_PASSWORD_LENGTH} characters.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {submittedEmail ? (
            <div className="space-y-4">
              <Alert variant="success">
                <strong>Account created for {submittedEmail}.</strong> Check your email inbox for a
                verification link to activate your account before signing in.
              </Alert>
              <Link href="/login" className={buttonClasses({ variant: 'primary', className: 'w-full' })}>
                Continue to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} aria-labelledby="register-heading" className="space-y-4" noValidate>
              {formError ? (
                <Alert variant="error">
                  <span>{formError}</span>
                  {conflictStatus ? (
                    <span className="ml-1.5">
                      <Link href="/login" className="font-semibold underline">
                        Sign in instead
                      </Link>
                    </span>
                  ) : null}
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="register-name">Full name (optional)</Label>
                <Input
                  ref={nameRef}
                  id="register-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (fieldErrors.name) {
                      validateField('name', { name: next });
                    }
                  }}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, name: true }));
                    validateField('name');
                  }}
                  autoComplete="name"
                  enterKeyHint="next"
                  maxLength={100}
                  placeholder="Ada Lovelace"
                  hasError={Boolean(fieldErrors.name && (touched.name || formError))}
                  aria-invalid={fieldErrors.name ? 'true' : undefined}
                  aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
                />
                {fieldErrors.name && (touched.name || formError) ? (
                  <FieldError id="register-name-error">{fieldErrors.name}</FieldError>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="register-email">Email address</Label>
                <Input
                  ref={emailRef}
                  id="register-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    if (fieldErrors.email) {
                      validateField('email', { email: next });
                    }
                  }}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, email: true }));
                    validateField('email');
                  }}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder="you@company.com"
                  required
                  hasError={Boolean(fieldErrors.email && (touched.email || formError))}
                  aria-invalid={fieldErrors.email ? 'true' : undefined}
                  aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                />
                {fieldErrors.email && (touched.email || formError) ? (
                  <FieldError id="register-email-error">{fieldErrors.email}</FieldError>
                ) : null}
              </div>

              <div className="space-y-2">
                <PasswordField
                  id="register-password"
                  name="password"
                  label="Password"
                  value={password}
                  onChange={(next) => {
                    setPassword(next);
                    if (fieldErrors.password) {
                      validateField('password', { password: next });
                    }
                  }}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, password: true }));
                    validateField('password');
                  }}
                  autoComplete="new-password"
                  enterKeyHint="done"
                  hint={`Minimum ${MIN_PASSWORD_LENGTH} characters.`}
                  error={touched.password || formError ? fieldErrors.password : undefined}
                />
                <div className="flex items-center gap-1.5 text-xs text-muted">
                  <CheckCircle2
                    className={meetsLength ? 'h-3.5 w-3.5 text-success' : 'h-3.5 w-3.5 text-subtle'}
                    aria-hidden="true"
                  />
                  <span>At least {MIN_PASSWORD_LENGTH} characters</span>
                </div>
              </div>

              <Button type="submit" className="w-full" loading={isSubmitting}>
                {isSubmitting ? 'Creating account…' : 'Create account'}
              </Button>
            </form>
          )}

          <div className="border-t border-border pt-4 text-xs text-muted">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-accent-text hover:underline">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
