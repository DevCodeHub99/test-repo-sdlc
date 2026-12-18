import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@custom-auth/react';
import RegisterPage from '@/app/register/page';
import LoginPage from '@/app/login/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify({ user: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )
  );
});

describe('Auth Portal UI Accessibility & Validation', () => {
  it('renders /register with accessible labels, password toggle, and client validation errors', async () => {
    render(
      <AuthProvider apiBaseUrl="/api/auth" tokenStorage="cookie">
        <RegisterPage />
      </AuthProvider>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    const toggleBtn = screen.getByRole('button', { name: /^show$/i });

    expect(emailInput).toHaveAttribute('autocomplete', 'username');
    expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');
    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');

    // Submit empty form -> shows field errors
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => {
      expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('renders /login with multi-auth tabs, passkey button, and proper autocomplete attributes', async () => {
    render(
      <AuthProvider apiBaseUrl="/api/auth" tokenStorage="cookie">
        <LoginPage />
      </AuthProvider>
    );

    const emailInput = screen.getByLabelText(/email address/i, { selector: '#login-email' });
    const passwordInput = screen.getByLabelText(/^password$/i, { selector: '#login-password' });

    await waitFor(() => {
      expect(emailInput).toHaveAttribute('autocomplete', 'username');
      expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');
    });

    expect(screen.getByRole('tab', { name: /password/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: /sign in with a passkey/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /magic link/i }));
    expect(screen.getByRole('button', { name: /send magic link/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /email code/i }));
    expect(screen.getByRole('button', { name: /send 6-digit code/i })).toBeInTheDocument();
  });
});
