# Auth Portal (`@custom-auth` v1.1.0 Full-Stack Multi-Auth)

Next.js App Router authentication portal built with `@custom-auth/core`, `@custom-auth/nextjs`, `@custom-auth/react`, `@custom-auth/prisma` (PostgreSQL), and `@custom-auth/adapter-nodemailer` (SMTP), targeting Vercel hosting.

## Capabilities

- **Email & Password**: Registration with email verification, login, forgot/reset password, and session revocation.
- **Passwordless**: Magic Link (`/magic-link`) and 6-digit Email OTP.
- **Passkeys (WebAuthn)**: Register/remove passkeys in `/dashboard` and sign in with passkeys on `/login`.
- **MFA (TOTP)**: Enable/disable TOTP authenticator app in `/dashboard` and complete MFA challenges on `/login`.
- **Plugins & RBAC**:
  - `sessionsPlugin` — list and revoke active sessions
  - `apiKeysPlugin` (`PrismaApiKeyStore`) — create, list, and revoke SHA-256-hashed API keys with RBAC scope enforcement (`user` / `admin`)
  - `auditLogPlugin` — persist masked authentication events to PostgreSQL (`AuditLog`)

## Local Setup

1. Copy `.env.example` to `.env.local` and configure:
   - `AUTH_SECRET` (32+ random characters; required in production)
   - `DATABASE_URL` (PostgreSQL connection string)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (non-production falls back to `ConsoleEmailAdapter` when `SMTP_HOST` is unset)
2. Install dependencies, push the Prisma schema, and start the dev server:

```bash
npm install
npx prisma db push
npm run dev
```

3. Run verification checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Routes

- `/register` — Sign up with email verification
- `/verify-email` — Email verification landing page
- `/login` — Sign in via Password (+ MFA challenge), Passkey, Magic Link, or Email OTP
- `/magic-link` — Magic link verification landing page
- `/forgot-password` — Request password reset link
- `/reset-password` — Set new password and revoke prior sessions
- `/dashboard` — Protected portal: profile/role, Passkeys, TOTP MFA, API keys, active sessions, and audit log
- `/api/auth/[...auth]` — `@custom-auth/core` catch-all route handler
- `/api/passkeys` — List/remove registered passkeys for the signed-in user
- `/api/audit-logs` — List masked audit log events (RBAC: `admin` sees all, `user` sees own)
