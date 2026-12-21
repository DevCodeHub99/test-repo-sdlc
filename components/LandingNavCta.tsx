'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@custom-auth/react';
import { buttonClasses } from '@/components/ui/button';

export function LandingNavCta() {
  const { user, isLoading } = useAuth();

  if (!isLoading && user) {
    return (
      <Link href="/dashboard" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
        <span>Open dashboard</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className={buttonClasses({
          variant: 'ghost',
          size: 'sm',
          className: 'hidden sm:inline-flex',
        })}
      >
        Sign in
      </Link>
      <Link href="/register" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
        Create account
      </Link>
    </div>
  );
}

export function HeroPrimaryCta() {
  const { user, isLoading } = useAuth();

  if (!isLoading && user) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/dashboard" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
          <span>Go to dashboard</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/login" className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
          Switch account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link href="/register" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
        <span>Create account</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <Link href="/login" className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
        Sign in
      </Link>
    </div>
  );
}
