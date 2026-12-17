// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ConsoleEmailAdapter, MemoryAdapter } from '@custom-auth/core';
import { withAuth } from '@custom-auth/nextjs';
import { createConfiguredAuth } from '@/lib/auth';
import { validateRegisterInput } from '@/lib/validation';
import { PUBLIC_PATHS } from '@/middleware';

const TEST_SECRET = 'test-secret-key-for-vitest-at-least-32-characters-long';
const TEST_APP_URL = 'http://localhost:3000';

function createTestHarness() {
  const logs: string[] = [];
  const adapter = new MemoryAdapter({ allowInProduction: true, warnInProduction: false });
  const emailAdapter = new ConsoleEmailAdapter({
    allowInProduction: true,
    warnInProduction: false,
    logger: (msg) => logs.push(msg),
  });
  const auth = createConfiguredAuth({
    adapter,
    emailAdapter,
    secret: TEST_SECRET,
    appUrl: TEST_APP_URL,
  });
  return { auth, adapter, logs };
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
});
