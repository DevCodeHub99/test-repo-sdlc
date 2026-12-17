import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';

export default function HomePage() {
  return (
    <AuthShell>
      <section className="card" aria-labelledby="home-heading">
        <h1 id="home-heading">Auth Portal Pilot</h1>
        <p className="subtitle">
          Sign up, verify your email, manage active sessions, and reset your password using{' '}
          <code>@custom-auth</code> with HttpOnly cookie sessions.
        </p>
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
