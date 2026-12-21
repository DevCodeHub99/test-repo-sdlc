import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { HeroPrimaryCta, LandingNavCta } from '@/components/LandingNavCta';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';

const CAPABILITIES = [
  {
    icon: Lock,
    title: 'Email & Password',
    description:
      'Account registration with email verification, password reset links, and automatic session revocation on reset.',
  },
  {
    icon: Mail,
    title: 'Magic Links',
    description:
      'One-click passwordless sign-in links delivered over SMTP with single-use hashed verification tokens.',
  },
  {
    icon: Smartphone,
    title: '6-Digit Email OTP',
    description:
      'Time-limited one-time codes with paste-friendly entry and clean retry handling.',
  },
  {
    icon: Fingerprint,
    title: 'Passkeys (WebAuthn)',
    description:
      'Hardware-backed or platform biometric sign-in with credential management directly in the dashboard.',
  },
  {
    icon: ShieldCheck,
    title: 'TOTP Two-Factor (MFA)',
    description:
      'Authenticator app QR setup, one-tap manual secret copy, and login-time 6-digit verification.',
  },
  {
    icon: Users,
    title: 'Session Control',
    description:
      'Inspect active sessions across devices, revoke individual sessions, or sign out all other sessions.',
  },
  {
    icon: KeyRound,
    title: 'Scoped API Keys',
    description:
      'Generate role-constrained API keys with configurable expiration and one-click revocation.',
  },
  {
    icon: Shield,
    title: 'Role-Based Access (RBAC)',
    description:
      'Server-enforced user and admin permissions governing API key scopes and audit log visibility.',
  },
  {
    icon: Activity,
    title: 'Masked Audit Logs',
    description:
      'Persistent PostgreSQL authentication audit trail with email PII masking and per-user scoping.',
  },
];

const SECURITY_PRACTICES = [
  {
    title: 'HttpOnly, SameSite=Lax session cookies',
    detail:
      'Session tokens stay out of browser JavaScript and are verified against PostgreSQL on protected API routes.',
  },
  {
    title: 'Strict origin & CSRF protection',
    detail:
      'Mutations validate request origins against Vercel preview/production hostnames and configured app URLs.',
  },
  {
    title: 'Encrypted TOTP secrets & masked audit PII',
    detail:
      'Authenticator secrets are encrypted at rest and audit events mask email addresses before persistence.',
  },
  {
    title: 'Fail-fast production secret enforcement',
    detail:
      'Runtime checks reject missing or weak placeholder secrets in production before serving protected routes.',
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-foreground">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight text-foreground no-underline"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="whitespace-nowrap">Auth Portal</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-5">
            <a
              href="#capabilities"
              className="hidden text-sm text-muted transition-colors hover:text-foreground sm:inline"
            >
              Capabilities
            </a>
            <a
              href="#security"
              className="hidden text-sm text-muted transition-colors hover:text-foreground sm:inline"
            >
              Security
            </a>
            <LandingNavCta />
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
            <div className="space-y-6 lg:col-span-6">
              <Badge variant="info">Full-Stack IAM · @custom-auth v1.1.0</Badge>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                Identity &amp; access control built for modern web apps
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted">
                Password, magic link, 6-digit email OTP, WebAuthn passkeys, and TOTP MFA in one cohesive portal—backed by Prisma, Neon PostgreSQL, and Nodemailer SMTP.
              </p>
              <HeroPrimaryCta />
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  HttpOnly cookie sessions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  PostgreSQL persistence
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  Masked audit trail
                </span>
              </div>
            </div>

            {/* Product UI preview composition */}
            <div className="lg:col-span-6" aria-hidden="true">
              <div className="rounded-xl border border-border bg-surface p-5 shadow-md">
                <div className="flex items-center justify-between gap-2 border-b border-border pb-3.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-border-strong" />
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-border-strong" />
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-border-strong" />
                    <span className="ml-1 truncate font-mono text-xs text-subtle">
                      /dashboard · Security Workspace
                    </span>
                  </div>
                  <Badge variant="success" className="shrink-0">MFA Active</Badge>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-muted p-1 text-center text-xs font-medium">
                  <div className="rounded-md bg-surface py-1.5 text-foreground shadow-sm">
                    Password
                  </div>
                  <div className="py-1.5 text-muted">Magic link</div>
                  <div className="py-1.5 text-muted">Email code</div>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Fingerprint className="h-4 w-4 text-accent" />
                      <div>
                        <p className="text-xs font-medium text-foreground">Hardware Passkey</p>
                        <p className="text-[11px] text-muted">WebAuthn · Synced</p>
                      </div>
                    </div>
                    <Badge variant="success">Verified</Badge>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-4 w-4 text-accent" />
                      <div>
                        <p className="text-xs font-medium text-foreground">Scoped API Key</p>
                        <p className="font-mono text-[11px] text-muted">ca_live_•••• · read:profile</p>
                      </div>
                    </div>
                    <Badge>Active</Badge>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Activity className="h-4 w-4 text-accent" />
                      <div>
                        <p className="text-xs font-medium text-foreground">Audit Event</p>
                        <p className="font-mono text-[11px] text-muted">
                          login · vi***@example.com
                        </p>
                      </div>
                    </div>
                    <Badge variant="success">success</Badge>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Authentication &amp; access modules
            </h2>
            <p className="text-sm text-muted">
              Every authentication method and account control available in this portal.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-xl border border-border bg-surface p-5 shadow-sm transition-colors hover:border-border-strong"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-foreground">{cap.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{cap.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Security */}
        <section id="security" className="border-t border-border bg-surface-muted/35">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-4">
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                  Built-in security defaults
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  Controls enforced at the server and storage layers on every request.
                </p>
                <div className="pt-2">
                  <Link
                    href="/login"
                    className="text-sm font-medium text-accent-text hover:underline"
                  >
                    Try the sign-in flow &rarr;
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
                {SECURITY_PRACTICES.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border bg-surface p-5 shadow-sm"
                  >
                    <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-foreground" aria-hidden="true" />
            <span className="font-medium text-foreground">Auth Portal</span>
            <span>· Powered by @custom-auth</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-5">
            <Link href="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Create account
            </Link>
            <Link href="/forgot-password" className="hover:text-foreground">
              Reset password
            </Link>
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
