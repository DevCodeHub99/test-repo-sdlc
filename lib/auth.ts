import {
  ConsoleEmailAdapter,
  type CustomAuth,
  InMemoryRateLimitStore,
  MemoryAdapter,
  RateLimiter,
  createAuth,
  sessionsPlugin,
} from '@custom-auth/core';
import { getAllowedOrigins, getAppUrl, getAuthSecret } from '@/lib/env';

export { getAllowedOrigins, getAppUrl, getAuthSecret };

export interface CreateConfiguredAuthOptions {
  adapter?: MemoryAdapter;
  emailAdapter?: ConsoleEmailAdapter;
  secret?: string;
  appUrl?: string;
  allowedOrigins?: string[];
}

/**
 * Creates a configured CustomAuth instance for the Option B Zero-DB Pilot.
 * Uses MemoryAdapter + ConsoleEmailAdapter (in-memory per server instance).
 */
export function createConfiguredAuth(options: CreateConfiguredAuthOptions = {}): CustomAuth {
  const adapter =
    options.adapter ??
    new MemoryAdapter({
      allowInProduction: true,
      warnInProduction: false,
    });

  const emailAdapter =
    options.emailAdapter ??
    new ConsoleEmailAdapter({
      allowInProduction: true,
      warnInProduction: false,
    });

  const appUrl = options.appUrl ?? getAppUrl();

  return createAuth({
    secret: options.secret ?? getAuthSecret(),
    appUrl,
    basePath: '/api/auth',
    adapter,
    emailAdapter,
    emailVerification: true,
    requireVerifiedEmail: true,
    verifyEmailUrl: `${appUrl}/verify-email`,
    resetPasswordUrl: `${appUrl}/reset-password`,
    cookies: {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      omitTokenInResponse: true,
    },
    csrf: {
      allowedOrigins: options.allowedOrigins ?? getAllowedOrigins(appUrl),
    },
    rateLimiter: new RateLimiter(new InMemoryRateLimitStore()),
    rateLimit: {
      trustProxy: true,
      trustedProxyHops: 1,
    },
    plugins: [sessionsPlugin()],
  });
}

const globalForAuth = globalThis as typeof globalThis & {
  __customAuthInstance?: CustomAuth;
};

/**
 * Lazily initializes and caches the singleton CustomAuth instance across HMR reloads.
 */
export function getAuth(): CustomAuth {
  if (!globalForAuth.__customAuthInstance) {
    globalForAuth.__customAuthInstance = createConfiguredAuth();
  }
  return globalForAuth.__customAuthInstance;
}
