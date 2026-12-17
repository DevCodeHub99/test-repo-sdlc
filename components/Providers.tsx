'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from '@custom-auth/react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider apiBaseUrl="/api/auth" tokenStorage="cookie">
      {children}
    </AuthProvider>
  );
}
