const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-change-in-production-32chars';

const WEAK_SECRETS = new Set([
  'secret',
  'changeme',
  'password',
  'default',
  'dev-only-insecure-secret-change-in-production',
  'dev-only-insecure-secret-change-in-production-32chars',
  'replace-with-a-32-character-random-secret-key',
]);

export function isValidProductionSecret(secret: string | undefined): secret is string {
  if (!secret) return false;
  const trimmed = secret.trim();
  if (trimmed.length < 32) return false;
  return !WEAK_SECRETS.has(trimmed.toLowerCase());
}

export function getAuthSecret(options?: { required?: boolean }): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) {
    if (options?.required && process.env.NODE_ENV === 'production' && !isValidProductionSecret(configured)) {
      throw new Error(
        'AUTH_SECRET must be at least 32 characters and not a placeholder secret in production.'
      );
    }
    return configured;
  }

  if (process.env.NODE_ENV !== 'production') {
    return DEV_FALLBACK_SECRET;
  }

  if (options?.required) {
    throw new Error('AUTH_SECRET environment variable is required in production.');
  }

  return '';
}

export interface SmtpEnvConfig {
  host: string;
  port: number;
  secure: boolean;
  auth?: {
    user: string;
    pass: string;
  };
  from: string;
}

export function getSmtpConfig(): SmtpEnvConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;

  const rawPort = process.env.SMTP_PORT?.trim();
  const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : 587;
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 587;

  const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure = rawSecure ? rawSecure === 'true' : port === 465;

  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || 'Auth Portal <noreply@localhost>';

  return {
    host,
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
    from,
  };
}

function normalizeOrigin(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return null;
  }
}

export function getAppUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  if (process.env.VERCEL_ENV === 'production') {
    const prodOrigin = normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
    if (prodOrigin) return prodOrigin;
  }

  const vercelOrigin = normalizeOrigin(process.env.VERCEL_URL);
  if (vercelOrigin) return vercelOrigin;

  return 'http://localhost:3000';
}

export function getAllowedOrigins(appUrl?: string): string[] {
  const origins = new Set<string>();
  const candidates = [
    appUrl ?? getAppUrl(),
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ];
  for (const candidate of candidates) {
    const origin = normalizeOrigin(candidate);
    if (origin) {
      origins.add(origin);
    }
  }
  return Array.from(origins);
}
