import Link from 'next/link';
import type { ReactNode } from 'react';

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="portal-page">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="portal-header">
        <div className="portal-header-inner">
          <Link href="/" className="brand-link">
            Auth Portal
          </Link>
          <nav aria-label="Primary" className="portal-nav">
            <Link href="/login">Sign in</Link>
            <Link href="/register">Create account</Link>
            <Link href="/dashboard">Dashboard</Link>
          </nav>
        </div>
      </header>
      <main id="main-content" className="portal-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
