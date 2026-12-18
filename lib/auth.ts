import { SmtpEmailAdapter } from '@custom-auth/adapter-nodemailer';
import {
  type ApiKeyStore,
  type AuditLogEntry,
  ConsoleEmailAdapter,
  type CustomAuth,
  type DatabaseAdapter,
  type EmailAdapter,
  InMemoryRateLimitStore,
  MemoryAdapter,
  MemoryApiKeyStore,
  MissingConfigError,
  RateLimiter,
  apiKeysPlugin,
  auditLogPlugin,
  createAuth,
  sessionsPlugin,
} from '@custom-auth/core';
import { PrismaAdapter } from '@custom-auth/prisma';
import { getAllowedOrigins, getAppUrl, getAuthSecret, getSmtpConfig } from '@/lib/env';
import { PrismaApiKeyStore, createPrismaAuditWriter, getPrisma, maskAuditPii } from '@/lib/prisma';
import { authorizeApiKeyScopes } from '@/lib/rbac';

export { getAllowedOrigins, getAppUrl, getAuthSecret };

export interface CreateConfiguredAuthOptions {
  adapter?: DatabaseAdapter;
  emailAdapter?: EmailAdapter;
  apiKeyStore?: ApiKeyStore;
  onAuditEvent?: (entry: AuditLogEntry) => void | Promise<void>;
  secret?: string;
  appUrl?: string;
  allowedOrigins?: string[];
}

function resolveDatabaseAdapter(): DatabaseAdapter {
  if (process.env.DATABASE_URL?.trim()) {
    return new PrismaAdapter(getPrisma());
  }
  if (process.env.NODE_ENV === 'production') {
    throw new MissingConfigError('DATABASE_URL environment variable is required in production.');
  }
  return new MemoryAdapter({
    allowInProduction: true,
    warnInProduction: false,
  });
}

function resolveEmailAdapter(): EmailAdapter {
  const smtp = getSmtpConfig();
  if (smtp) {
    return new SmtpEmailAdapter({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: smtp.auth,
      from: smtp.from,
    });
  }
  if (process.env.NODE_ENV === 'production') {
    throw new MissingConfigError(
      'SMTP_HOST environment variable is required in production for email delivery.'
    );
  }
  return new ConsoleEmailAdapter({
    allowInProduction: true,
    warnInProduction: false,
  });
}

function resolveApiKeyStore(): ApiKeyStore {
  if (process.env.DATABASE_URL?.trim()) {
    return new PrismaApiKeyStore(getPrisma());
  }
  return new MemoryApiKeyStore({ warnInProduction: false });
}

function resolveAuditHandler(): (entry: AuditLogEntry) => void | Promise<void> {
  if (process.env.DATABASE_URL?.trim()) {
    return createPrismaAuditWriter(getPrisma());
  }
  return (entry) => {
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[custom-auth:audit] ${JSON.stringify(entry)}`);
    }
  };
}

/**
 * Creates a configured CustomAuth instance with multi-auth, plugins, and RBAC.
 * Uses PrismaAdapter + SmtpEmailAdapter when configured, with non-production fallbacks for tests/dev.
 */
export function createConfiguredAuth(options: CreateConfiguredAuthOptions = {}): CustomAuth {
  const secret = options.secret ?? getAuthSecret({ required: true });
  const adapter = options.adapter ?? resolveDatabaseAdapter();
  const emailAdapter = options.emailAdapter ?? resolveEmailAdapter();
  const apiKeyStore = options.apiKeyStore ?? resolveApiKeyStore();
  const rawAuditHandler = options.onAuditEvent ?? resolveAuditHandler();
  const onAuditEvent = (entry: AuditLogEntry) => rawAuditHandler(maskAuditPii(entry));
  const appUrl = options.appUrl ?? getAppUrl();

  return createAuth({
    secret,
    appUrl,
    basePath: '/api/auth',
    adapter,
    emailAdapter,
    emailVerification: true,
    requireVerifiedEmail: true,
    verifyEmailUrl: `${appUrl}/verify-email`,
    resetPasswordUrl: `${appUrl}/reset-password`,
    magicLinkUrl: `${appUrl}/magic-link`,
    passwordless: {
      magicLink: true,
      otp: true,
    },
    webauthn: true,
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
    plugins: [
      sessionsPlugin(),
      apiKeysPlugin({
        store: apiKeyStore,
        authorizeScopes: (session, requestedScopes) =>
          authorizeApiKeyScopes(session.user.role, requestedScopes),
      }),
      auditLogPlugin({
        piiMode: 'raw',
        onEvent: onAuditEvent,
      }),
    ],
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
