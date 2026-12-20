'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from '@custom-auth/react';
import { ThemeProvider } from '@/components/ThemeProvider';
import { ToastProvider } from '@/components/ui/toast';
import { TooltipProvider } from '@/components/ui/tooltip';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={250}>
        <ToastProvider>
          <AuthProvider apiBaseUrl="/api/auth" tokenStorage="cookie">
            {children}
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
