import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';

export default function HomePage() {
  return (
    <AuthShell>
      <section className="card" aria-labelledby="home-heading">
        <h1 id="home-heading">Auth Portal</h1>
        <p className="subtitle">
          Full-stack multi-auth portal powered by <code>@custom-auth</code>, Prisma + PostgreSQL,
          and Nodemailer SMTP with HttpOnly cookie sessions.
        </p>
        <ul style={{ margin: '0 0 1.25rem', paddingLeft: '1.25rem', color: 'var(--text-muted)' }}>
          <li>Email &amp; Password with email verification and password reset</li>
          <li>Passwordless sign-in via Magic Link and 6-digit Email OTP</li>
          <li>Passkeys (WebAuthn) and TOTP two-factor authentication (MFA)</li>
          <li>Active session management, scoped API keys, RBAC, and audit logs</li>
        </ul>
        <div className="cta-row">
          <Link href="/login" className="btn btn-primary">
            Sign in
          </Link>
          <Link href="/register" className="btn btn-secondary">
            Create account
          </Link>
          <Link href="/dashboard" className="btn btn-secondary">
            Open dashboard
          </Link>
        </div>
      </section>
    </AuthShell>
  );
}
