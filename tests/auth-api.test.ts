// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { type AuditLogEntry, ConsoleEmailAdapter, MemoryAdapter } from '@custom-auth/core';
import { withAuth } from '@custom-auth/nextjs';
import { createConfiguredAuth, getAllowedOrigins, getAppUrl, getAuthSecret } from '@/lib/auth';
import { maskAuditPii } from '@/lib/prisma';
import { rbac } from '@/lib/rbac';
import { validateRegisterInput } from '@/lib/validation';
import middleware, { PUBLIC_PATHS } from '@/middleware';

const TEST_SECRET = 'test-secret-key-for-vitest-at-least-32-characters-long';
const TEST_APP_URL = 'http://localhost:3000';

function createTestHarness() {
  const logs: string[] = [];
  const auditEvents: AuditLogEntry[] = [];
  const adapter = new MemoryAdapter({ allowInProduction: true, warnInProduction: false });
  const emailAdapter = new ConsoleEmailAdapter({
    allowInProduction: true,
    warnInProduction: false,
    logger: (msg) => logs.push(msg),
  });
  const auth = createConfiguredAuth({
    adapter,
    emailAdapter,
    onAuditEvent: (entry) => {
      auditEvents.push(entry);
    },
    secret: TEST_SECRET,
    appUrl: TEST_APP_URL,
  });
  return { auth, adapter, logs, auditEvents };
}

function extractLinkFromLogs(logs: string[], pathSegment: string): URL {
  const match = logs
    .map((line) => line.match(/https?:\/\/[^\s]+/g))
    .flat()
    .find((url) => url?.includes(pathSegment));
  if (!match) {
    throw new Error(`Expected link containing ${pathSegment} in logs: ${logs.join('\n')}`);
  }
  return new URL(match);
}

function extractCookieValue(setCookieHeader: string | null, name = 'auth-token'): string | null {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(new RegExp(`${name}=([^;]+)`));
  return match ? match[1] : null;
}

function makeJsonRequest(
  path: string,
  method: string,
  body?: unknown,
  cookie?: string,
  ip = '198.51.100.10'
): Request {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    'x-forwarded-for': ip,
    origin: TEST_APP_URL,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (cookie) {
    headers['Cookie'] = `auth-token=${cookie}`;
  }
  return new Request(`${TEST_APP_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('Auth Portal API & Middleware Integration (AC1-AC4)', () => {
  it('AC1: validates registration input, rejects duplicates with 409, logs verification link, and activates account', async () => {
    const invalid = validateRegisterInput({ email: 'bad-email', password: 'short' });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.email).toBeDefined();
    expect(invalid.fieldErrors.password).toBeDefined();

    const { auth, logs } = createTestHarness();

    // 1. Register user
    const regRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'alice@example.com',
        password: 'Password123!',
        name: 'Alice',
      })
    );
    expect(regRes.status).toBe(201);
    const regBody = (await regRes.json()) as { requiresEmailVerification?: boolean };
    expect(regBody.requiresEmailVerification).toBe(true);

    // 2. Duplicate email -> 409
    const dupRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'alice@example.com',
        password: 'Password123!',
      })
    );
    expect(dupRes.status).toBe(409);

    // 3. Login before verification -> 403
    const unverifiedLogin = await auth.handleRequest(
      makeJsonRequest('/api/auth/login', 'POST', {
        email: 'alice@example.com',
        password: 'Password123!',
      })
    );
    expect(unverifiedLogin.status).toBe(403);

    // 4. Extract verification link from ConsoleEmailAdapter logs and verify
    const verifyPageUrl = extractLinkFromLogs(logs, '/verify-email');
    const token = verifyPageUrl.searchParams.get('token');
    const email = verifyPageUrl.searchParams.get('email');
    expect(token).toBeTruthy();
    expect(email).toBe('alice@example.com');

    const verifyRes = await auth.handleRequest(
      makeJsonRequest(
        `/api/auth/verify-email?token=${encodeURIComponent(token!)}&email=${encodeURIComponent(email!)}`,
        'GET'
      )
    );
    expect(verifyRes.status).toBe(200);

    // 5. Token reuse is rejected
    const reuseRes = await auth.handleRequest(
      makeJsonRequest(
        `/api/auth/verify-email?token=${encodeURIComponent(token!)}&email=${encodeURIComponent(email!)}`,
        'GET'
      )
    );
    expect(reuseRes.ok).toBe(false);
  });

  it('AC2: issues HttpOnly cookie on login, lists/revokes sessions, returns 401 on bad credentials, and rate-limits failures', async () => {
    const { auth, logs } = createTestHarness();

    await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'bob@example.com',
        password: 'Password123!',
        name: 'Bob',
      })
    );
    const verifyUrl = extractLinkFromLogs(logs, '/verify-email');
    await auth.handleRequest(
      makeJsonRequest(
        `/api/auth/verify-email?${verifyUrl.searchParams.toString()}`,
        'GET'
      )
    );

    // Wrong credentials -> 401
    const badLogin = await auth.handleRequest(
      makeJsonRequest(
        '/api/auth/login',
        'POST',
        { email: 'bob@example.com', password: 'WrongPassword!' },
        undefined,
        '198.51.100.20'
      )
    );
    expect(badLogin.status).toBe(401);

    // Successful login -> 200 + HttpOnly cookie + omitted token in JSON
    const loginRes = await auth.handleRequest(
      makeJsonRequest(
        '/api/auth/login',
        'POST',
        { email: 'bob@example.com', password: 'Password123!' },
        undefined,
        '198.51.100.21'
      )
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie');
    expect(setCookie).toContain('HttpOnly');
    const cookieToken = extractCookieValue(setCookie);
    expect(cookieToken).toBeTruthy();

    const loginJson = (await loginRes.json()) as { token?: string; user: { email: string } };
    expect(loginJson.token).toBeUndefined();
    expect(loginJson.user.email).toBe('bob@example.com');

    // List active sessions
    const sessionsRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/sessions', 'GET', undefined, cookieToken!)
    );
    expect(sessionsRes.status).toBe(200);
    const sessionsJson = (await sessionsRes.json()) as { sessions: Array<{ current: boolean }> };
    expect(sessionsJson.sessions.length).toBe(1);
    expect(sessionsJson.sessions[0].current).toBe(true);

    // Sign out
    const logoutRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/logout', 'POST', {}, cookieToken!)
    );
    expect(logoutRes.status).toBe(200);

    // Repeated failed logins trigger rate limiting (429)
    let hitRateLimit = false;
    for (let i = 0; i < 12; i += 1) {
      const attempt = await auth.handleRequest(
        makeJsonRequest(
          '/api/auth/login',
          'POST',
          { email: 'ratelimit@example.com', password: 'WrongPassword!' },
          undefined,
          '198.51.100.99'
        )
      );
      if (attempt.status === 429) {
        hitRateLimit = true;
        break;
      }
    }
    expect(hitRateLimit).toBe(true);
  });

  it('AC3: resets password, revokes old sessions, and rejects reused reset tokens', async () => {
    const { auth, logs } = createTestHarness();

    await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'carol@example.com',
        password: 'OldPassword123!',
      })
    );
    const verifyUrl = extractLinkFromLogs(logs, '/verify-email');
    await auth.handleRequest(
      makeJsonRequest(`/api/auth/verify-email?${verifyUrl.searchParams.toString()}`, 'GET')
    );

    const loginRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/login', 'POST', {
        email: 'carol@example.com',
        password: 'OldPassword123!',
      })
    );
    const oldCookie = extractCookieValue(loginRes.headers.get('set-cookie'));
    expect(oldCookie).toBeTruthy();

    // Request password reset
    const forgotRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/forgot-password', 'POST', { email: 'carol@example.com' })
    );
    expect(forgotRes.status).toBe(200);

    const resetUrl = extractLinkFromLogs(logs, '/reset-password');
    const resetToken = resetUrl.searchParams.get('token')!;
    const resetEmail = resetUrl.searchParams.get('email')!;

    // Reset password
    const resetRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/reset-password', 'POST', {
        token: resetToken,
        email: resetEmail,
        password: 'NewPassword456!',
      })
    );
    expect(resetRes.status).toBe(200);

    // Reusing the same reset token must fail
    const reuseResetRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/reset-password', 'POST', {
        token: resetToken,
        email: resetEmail,
        password: 'AnotherPassword789!',
      })
    );
    expect(reuseResetRes.ok).toBe(false);

    // Old session should be revoked (sessions list for old cookie is empty or 401)
    const oldSessionsRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/sessions', 'GET', undefined, oldCookie!)
    );
    if (oldSessionsRes.status === 200) {
      const data = (await oldSessionsRes.json()) as { sessions: unknown[] };
      expect(data.sessions.length).toBe(0);
    } else {
      expect(oldSessionsRes.status).toBe(401);
    }

    // Login with new password succeeds
    const newLoginRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/login', 'POST', {
        email: 'carol@example.com',
        password: 'NewPassword456!',
      })
    );
    expect(newLoginRes.status).toBe(200);
  });

  it('AC4: middleware redirects unauthenticated /dashboard requests and allows public paths & valid sessions', async () => {
    const mw = withAuth({
      secret: TEST_SECRET,
      loginUrl: '/login',
      publicPaths: PUBLIC_PATHS,
    });

    // Unauthenticated /dashboard -> 302 redirect to /login
    const unauthDash = await mw(new Request(`${TEST_APP_URL}/dashboard`));
    expect(unauthDash.status).toBe(302);
    expect(unauthDash.headers.get('location')).toBe(
      `${TEST_APP_URL}/login?callbackUrl=%2Fdashboard`
    );

    // Public path /login -> passes through
    const publicLogin = await mw(new Request(`${TEST_APP_URL}/login`));
    expect(publicLogin.status).toBe(200);
    expect(publicLogin.headers.get('x-middleware-next')).toBe('1');

    // Authenticated /dashboard -> passes through
    const { auth, logs } = createTestHarness();
    await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'dave@example.com',
        password: 'Password123!',
      })
    );
    const verifyUrl = extractLinkFromLogs(logs, '/verify-email');
    await auth.handleRequest(
      makeJsonRequest(`/api/auth/verify-email?${verifyUrl.searchParams.toString()}`, 'GET')
    );
    const loginRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/login', 'POST', {
        email: 'dave@example.com',
        password: 'Password123!',
      })
    );
    const cookie = extractCookieValue(loginRes.headers.get('set-cookie'));

    const authDash = await mw(
      new Request(`${TEST_APP_URL}/dashboard`, {
        headers: { Cookie: `auth-token=${cookie}` },
      })
    );
    expect(authDash.status).toBe(200);
    expect(authDash.headers.get('x-middleware-next')).toBe('1');
  });

  it('CSRF: resolves VERCEL_PROJECT_PRODUCTION_URL in production and allows production, branch, and deployment origins while rejecting untrusted origins', async () => {
    const prevEnv = {
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
      VERCEL_ENV: process.env.VERCEL_ENV,
      VERCEL_URL: process.env.VERCEL_URL,
      VERCEL_BRANCH_URL: process.env.VERCEL_BRANCH_URL,
      VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    };

    try {
      delete process.env.NEXT_PUBLIC_APP_URL;
      process.env.VERCEL_ENV = 'production';
      process.env.VERCEL_URL = 'test-repo-sdlc-abc123-team.vercel.app';
      process.env.VERCEL_BRANCH_URL = 'test-repo-sdlc-git-main-team.vercel.app';
      process.env.VERCEL_PROJECT_PRODUCTION_URL = 'test-repo-sdlc.vercel.app';

      expect(getAppUrl()).toBe('https://test-repo-sdlc.vercel.app');
      expect(getAllowedOrigins()).toEqual([
        'https://test-repo-sdlc.vercel.app',
        'https://test-repo-sdlc-git-main-team.vercel.app',
        'https://test-repo-sdlc-abc123-team.vercel.app',
      ]);

      const logs: string[] = [];
      const auth = createConfiguredAuth({
        secret: TEST_SECRET,
        emailAdapter: new ConsoleEmailAdapter({
          allowInProduction: true,
          warnInProduction: false,
          logger: (msg) => logs.push(msg),
        }),
      });

      // Production domain request with X-Requested-With -> 201 and verification link uses production URL
      const prodRegRes = await auth.handleRequest(
        new Request('https://test-repo-sdlc.vercel.app/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            origin: 'https://test-repo-sdlc.vercel.app',
            'x-forwarded-for': '198.51.100.50',
          },
          body: JSON.stringify({
            email: 'prod-user@example.com',
            password: 'Password123!',
          }),
        })
      );
      expect(prodRegRes.status).toBe(201);
      const verifyUrl = extractLinkFromLogs(logs, '/verify-email');
      expect(verifyUrl.origin).toBe('https://test-repo-sdlc.vercel.app');

      // Deployment-specific Vercel URL with X-CSRF-Protection -> passes CSRF (401 on bad creds, not 403 CSRF)
      const deployOriginRes = await auth.handleRequest(
        new Request('https://test-repo-sdlc-abc123-team.vercel.app/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Protection': '1',
            origin: 'https://test-repo-sdlc-abc123-team.vercel.app',
            'x-forwarded-for': '198.51.100.51',
          },
          body: JSON.stringify({
            email: 'prod-user@example.com',
            password: 'WrongPassword123!',
          }),
        })
      );
      expect(deployOriginRes.status).toBe(401);

      // Mismatched external origin -> 403 CSRF error even when custom header is set
      const evilOriginRes = await auth.handleRequest(
        new Request('https://test-repo-sdlc.vercel.app/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            origin: 'https://evil.example.com',
            'x-forwarded-for': '198.51.100.52',
          },
          body: JSON.stringify({
            email: 'prod-user@example.com',
            password: 'Password123!',
          }),
        })
      );
      expect(evilOriginRes.status).toBe(403);
      expect(await evilOriginRes.json()).toEqual({
        error: 'CSRF validation failed. Missing or mismatched origin / custom headers.',
      });

      // Missing origin/referer and custom headers -> 403 CSRF error
      const missingHeadersRes = await auth.handleRequest(
        new Request('https://test-repo-sdlc.vercel.app/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '198.51.100.53',
          },
          body: JSON.stringify({
            email: 'prod-user@example.com',
            password: 'Password123!',
          }),
        })
      );
      expect(missingHeadersRes.status).toBe(403);
    } finally {
      for (const [key, value] of Object.entries(prevEnv)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });

  it('Passwordless: supports Magic Link and Email OTP sign-in flows and rejects reused tokens/codes', async () => {
    const { auth, logs, auditEvents } = createTestHarness();

    // 1. Magic Link request + verify
    const mlReq = await auth.handleRequest(
      makeJsonRequest('/api/auth/magic-link', 'POST', {
        email: 'magic@example.com',
        callbackUrl: `${TEST_APP_URL}/magic-link`,
      })
    );
    expect(mlReq.status).toBe(200);

    const magicUrl = extractLinkFromLogs(logs, '/magic-link');
    const mlToken = magicUrl.searchParams.get('token')!;
    const mlEmail = magicUrl.searchParams.get('email')!;
    expect(mlToken).toBeTruthy();

    const mlVerify = await auth.handleRequest(
      makeJsonRequest(
        `/api/auth/magic-link/verify?token=${encodeURIComponent(mlToken)}&email=${encodeURIComponent(mlEmail)}`,
        'GET'
      )
    );
    expect(mlVerify.status).toBe(200);
    expect(extractCookieValue(mlVerify.headers.get('set-cookie'))).toBeTruthy();

    // Reuse must fail
    const mlReuse = await auth.handleRequest(
      makeJsonRequest(
        `/api/auth/magic-link/verify?token=${encodeURIComponent(mlToken)}&email=${encodeURIComponent(mlEmail)}`,
        'GET'
      )
    );
    expect(mlReuse.ok).toBe(false);

    // 2. Email OTP request + verify
    const otpReq = await auth.handleRequest(
      makeJsonRequest('/api/auth/otp', 'POST', { email: 'otp@example.com' })
    );
    expect(otpReq.status).toBe(200);

    const otpLine = logs.find((line) => /\b\d{6}\b/.test(line));
    const otpCode = otpLine?.match(/\b(\d{6})\b/)?.[1];
    expect(otpCode).toBeTruthy();

    const otpVerify = await auth.handleRequest(
      makeJsonRequest('/api/auth/otp/verify', 'POST', {
        email: 'otp@example.com',
        code: otpCode,
      })
    );
    expect(otpVerify.status).toBe(200);
    expect(extractCookieValue(otpVerify.headers.get('set-cookie'))).toBeTruthy();

    // Audit log plugin captured masked events
    expect(auditEvents.some((e) => e.event === 'magic-link-verify' && e.outcome === 'success')).toBe(true);
    expect(auditEvents.some((e) => e.event === 'otp-verify' && e.outcome === 'success')).toBe(true);
    expect(auditEvents.every((e) => !e.email || e.email.includes('***'))).toBe(true);
  });

  it('Plugins & RBAC: creates/lists/revokes scoped API keys and enforces role permissions', async () => {
    const { auth, logs } = createTestHarness();

    await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'apikeys@example.com',
        password: 'Password123!',
      })
    );
    const verifyUrl = extractLinkFromLogs(logs, '/verify-email');
    await auth.handleRequest(
      makeJsonRequest(`/api/auth/verify-email?${verifyUrl.searchParams.toString()}`, 'GET')
    );

    const loginRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/login', 'POST', {
        email: 'apikeys@example.com',
        password: 'Password123!',
      })
    );
    const cookie = extractCookieValue(loginRes.headers.get('set-cookie'))!;

    // Standard user requesting admin:access scope gets only permitted scopes
    const createKeyRes = await auth.handleRequest(
      makeJsonRequest(
        '/api/auth/api-keys',
        'POST',
        { name: 'CLI Key', scopes: ['read:profile', 'admin:access'], expiresInDays: 30 },
        cookie
      )
    );
    expect(createKeyRes.status).toBe(201);
    const created = (await createKeyRes.json()) as {
      key: string;
      apiKey: { id: string; scopes: string[] };
    };
    expect(created.key).toMatch(/^ca_live_/);
    expect(created.apiKey.scopes).toEqual(['read:profile']);

    const listKeysRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/api-keys', 'GET', undefined, cookie)
    );
    expect(listKeysRes.status).toBe(200);
    const listed = (await listKeysRes.json()) as { apiKeys: Array<{ id: string }> };
    expect(listed.apiKeys.length).toBe(1);

    const delKeyRes = await auth.handleRequest(
      makeJsonRequest(`/api/auth/api-keys/${created.apiKey.id}`, 'DELETE', undefined, cookie)
    );
    expect(delKeyRes.status).toBe(200);

    // RBAC check
    expect(rbac.hasPermission({ id: '1', email: 'u@e.com', role: 'user' }, 'read:audit:all')).toBe(false);
    expect(rbac.hasPermission({ id: '2', email: 'a@e.com', role: 'admin' }, 'read:audit:all')).toBe(true);
  });

  it('BL-1: fails fast in production when AUTH_SECRET is missing or weak', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.AUTH_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.AUTH_SECRET;

      expect(() => getAuthSecret({ required: true })).toThrow(/AUTH_SECRET/i);
      const res = await middleware(new Request(`${TEST_APP_URL}/dashboard`));
      expect(res.status).toBe(500);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevSecret === undefined) {
        delete process.env.AUTH_SECRET;
      } else {
        process.env.AUTH_SECRET = prevSecret;
      }
    }
  });

  it('preserves exact userId on audit events for per-user filtering while masking email PII', async () => {
    const { auth, logs, auditEvents } = createTestHarness();

    await auth.handleRequest(
      makeJsonRequest('/api/auth/register', 'POST', {
        email: 'audituser@example.com',
        password: 'Password123!',
      })
    );
    const verifyUrl = extractLinkFromLogs(logs, '/verify-email');
    await auth.handleRequest(new Request(verifyUrl.toString(), { method: 'GET' }));

    const loginRes = await auth.handleRequest(
      makeJsonRequest('/api/auth/login', 'POST', {
        email: 'audituser@example.com',
        password: 'Password123!',
      })
    );
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { user: { id: string } };

    const loginAudit = auditEvents.find(
      (entry) => entry.event === 'login' && entry.outcome === 'success'
    );
    expect(loginAudit).toBeDefined();
    expect(loginAudit?.userId).toBe(loginBody.user.id);

    const masked = maskAuditPii({
      ...loginAudit!,
      errorMessage: 'Failed for audituser@example.com',
    });
    expect(masked.userId).toBe(loginBody.user.id);
    expect(masked.email).toBe('au***@example.com');
    expect(masked.errorMessage).toBe('Failed for [redacted-email]');
  });
});
