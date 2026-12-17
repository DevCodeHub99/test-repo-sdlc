const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-change-in-production-32chars';

export function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== 'production') {
    return DEV_FALLBACK_SECRET;
  }
  return '';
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
