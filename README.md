# Auth Portal Pilot (Option B: Zero-DB)

Next.js App Router authentication portal built with `@custom-auth/core`, `@custom-auth/nextjs`, and `@custom-auth/react`, targeting Vercel hosting.

## Pilot Architecture Notes

- **Zero-DB Pilot (`MemoryAdapter`)**: Users, sessions, and verification/reset tokens are stored in-memory per server instance. On Vercel Serverless/Edge, state resets on cold starts and is not shared across concurrent instances.
- **Email Delivery (`ConsoleEmailAdapter`)**: Verification and password-reset links are logged to the server console instead of sending real emails.
- **Session Security**: Sessions use `HttpOnly`, `SameSite=Lax` cookies (`auth-token`) with `omitTokenInResponse: true` and CSRF header checks (`X-Requested-With`).

## Local Setup

1. Copy `.env.example` to `.env.local` and set a 32+ character `AUTH_SECRET`.
2. Install dependencies and run the dev server:

```bash
npm install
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
- `/login` — Sign in with HttpOnly cookie session
- `/forgot-password` — Request password reset link
- `/reset-password` — Set new password and revoke prior sessions
- `/dashboard` — Protected portal showing user profile, active sessions, and sign-out
- `/api/auth/[...auth]` — `@custom-auth/core` catch-all route handler
