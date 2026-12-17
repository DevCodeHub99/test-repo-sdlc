'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { validateRegisterInput } from '@/lib/validation';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  function validateField(field: 'name' | 'email' | 'password', nextValues?: {
    name?: string;
    email?: string;
    password?: string;
  }) {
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

  return (
    <AuthShell>
      <section className="auth-card" aria-labelledby="register-heading">
        <h1 id="register-heading">Create account</h1>
        <p className="subtitle">Register with your email and a password of at least 8 characters.</p>

        {submittedEmail ? (
          <div className="alert alert-success" role="status">
            <strong>Account created for {submittedEmail}.</strong> Check the server console output
            for your verification link to activate your account before signing in.
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-labelledby="register-heading" noValidate>
            {formError ? (
              <div className="alert alert-error" role="alert">
                {formError}
              </div>
            ) : null}

            <div className="form-group">
              <label htmlFor="register-name" className="form-label">
                Full name (optional)
              </label>
              <input
                ref={nameRef}
                id="register-name"
                name="name"
                type="text"
                className="form-input"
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
                aria-invalid={fieldErrors.name ? 'true' : undefined}
                aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
              />
              {fieldErrors.name && (touched.name || formError) ? (
                <span id="register-name-error" className="field-error" role="alert">
                  {fieldErrors.name}
                </span>
              ) : null}
            </div>

            <div className="form-group">
              <label htmlFor="register-email" className="form-label">
                Email address
              </label>
              <input
                ref={emailRef}
                id="register-email"
                name="email"
                type="email"
                className="form-input"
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
                required
                aria-invalid={fieldErrors.email ? 'true' : undefined}
                aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
              />
              {fieldErrors.email && (touched.email || formError) ? (
                <span id="register-email-error" className="field-error" role="alert">
                  {fieldErrors.email}
                </span>
              ) : null}
            </div>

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
              hint="Minimum 8 characters."
              error={touched.password || formError ? fieldErrors.password : undefined}
            />

            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        )}

        <div className="auth-footer">
          <span>
            Already have an account? <Link href="/login">Sign in</Link>
          </span>
        </div>
      </section>
    </AuthShell>
  );
}
