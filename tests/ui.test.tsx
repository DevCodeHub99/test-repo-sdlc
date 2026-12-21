import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@custom-auth/react';
import HomePage from '@/app/page';
import RegisterPage from '@/app/register/page';
import LoginPage from '@/app/login/page';
import { ThemeProvider } from '@/components/ThemeProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { CopyButton } from '@/components/ui/copy-button';
import { OtpInput } from '@/components/ui/otp-input';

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
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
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

    const magicTab = screen.getByRole('tab', { name: /magic link/i });
    fireEvent.mouseDown(magicTab);
    fireEvent.click(magicTab);
    expect(await screen.findByRole('button', { name: /send magic link/i })).toBeInTheDocument();

    const otpTab = screen.getByRole('tab', { name: /email code/i });
    fireEvent.mouseDown(otpTab);
    fireEvent.click(otpTab);
    expect(await screen.findByRole('button', { name: /send 6-digit code/i })).toBeInTheDocument();
  });

  it('renders landing page with capabilities, security practices, and navigation links', async () => {
    await act(async () => {
      render(
        <ThemeProvider>
          <AuthProvider apiBaseUrl="/api/auth" tokenStorage="cookie">
            <HomePage />
          </AuthProvider>
        </ThemeProvider>
      );
    });

    expect(
      screen.getByRole('heading', { name: /identity & access control built for modern web apps/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /authentication & access modules/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /built-in security defaults/i })).toBeInTheDocument();
  });

  it('supports light/dark theme switching via ThemeToggle', () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    const darkBtn = screen.getByRole('button', { name: /dark theme/i });
    fireEvent.click(darkBtn);
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightBtn = screen.getByRole('button', { name: /light theme/i });
    fireEvent.click(lightBtn);
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('supports 6-digit paste in OtpInput and clipboard feedback in CopyButton', async () => {
    const handleOtpChange = vi.fn();
    render(<OtpInput value="" onChange={handleOtpChange} />);

    const firstDigit = screen.getByLabelText(/digit 1 of 6/i);
    fireEvent.paste(firstDigit, {
      clipboardData: {
        getData: () => '482910',
      },
    });
    expect(handleOtpChange).toHaveBeenCalledWith('482910');

    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<CopyButton value="SECRET123" label="Copy key" />);
    fireEvent.click(screen.getByRole('button', { name: /copy key/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('SECRET123');
      expect(screen.getByText(/copied/i)).toBeInTheDocument();
    });
  });
});
