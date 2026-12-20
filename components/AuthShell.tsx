import Link from 'next/link';
import type { ReactNode } from 'react';
import { KeyRound, LockKeyhole, ShieldCheck, Fingerprint } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { buttonClasses } from '@/components/ui/button';

export function AuthShell({
  children,
  variant = 'split',
}: {
  children: ReactNode;
  variant?: 'split' | 'centered';
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-foreground">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground no-underline hover:opacity-85"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Auth Portal</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/login"
              className={buttonClasses({ variant: 'ghost', size: 'sm' })}
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className={buttonClasses({ variant: 'ghost', size: 'sm', className: 'hidden sm:inline-flex' })}
            >
              Create account
            </Link>
            <Link
              href="/dashboard"
              className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            >
              Dashboard
            </Link>
            <ThemeToggle className="ml-1" />
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col">
        {variant === 'split' ? (
          <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 lg:grid-cols-12">
            <aside
              aria-label="Platform security overview"
              className="hidden border-r border-border bg-surface-muted/40 px-10 py-12 lg:col-span-5 lg:flex lg:flex-col lg:justify-between"
            >
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
                  <LockKeyhole className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>@custom-auth v1.1.0 · PostgreSQL</span>
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                    Precision identity &amp; access control
                  </h2>
                  <p className="text-sm leading-relaxed text-muted">
                    Sign in with password, magic link, 6-digit email code, or hardware passkeys, backed by HttpOnly session cookies and TOTP verification.
                  </p>
                </div>

                <ul className="space-y-3 pt-2 text-sm text-muted">
                  <li className="flex items-start gap-3">
                    <Fingerprint className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span>Phishing-resistant WebAuthn passkeys and TOTP MFA</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span>RBAC-scoped API keys and active session revocation</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span>CSRF origin enforcement and masked audit event logs</span>
                  </li>
                </ul>
              </div>

              <p className="text-xs text-subtle">
                HttpOnly cookies · SameSite=Lax · Prisma + Neon PostgreSQL
              </p>
            </aside>

            <div className="flex items-center justify-center px-4 py-8 sm:px-6 lg:col-span-7 lg:px-12">
              <div className="w-full max-w-md">{children}</div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
            <div className="w-full">{children}</div>
          </div>
        )}
      </main>
    </div>
  );
}
