# Auth Portal Operational Runbook

## 1. Environment Variables

| Variable | Required in Prod | Description |
|---|---|---|
| `AUTH_SECRET` | Yes | 32+ char random secret (`openssl rand -base64 32`). Production requests fail fast (500) if missing or weak. |
| `DATABASE_URL` | Yes | PostgreSQL connection string for Prisma (`User`, `Session`, `VerificationToken`, `Authenticator`, `ApiKey`, `AuditLog`). |
| `SMTP_HOST` | Yes | SMTP server hostname for `@custom-auth/adapter-nodemailer`. Non-prod falls back to `ConsoleEmailAdapter` when unset. |
| `SMTP_PORT` | No | SMTP port (default `587`). |
| `SMTP_SECURE` | No | `'true'` for TLS (465), `'false'` for STARTTLS (587). |
| `SMTP_USER` / `SMTP_PASS` | Conditional | SMTP credentials when required by your mail provider. |
| `SMTP_FROM` | No | Sender address (default `Auth Portal <noreply@localhost>`). |
| `NEXT_PUBLIC_APP_URL` | No | Optional explicit origin override. On Vercel, `VERCEL_PROJECT_PRODUCTION_URL` (prod) and `VERCEL_URL` (preview) are used automatically. |

## 2. Database Schema & Migrations

Schema is defined in `prisma/schema.prisma`.

- Apply schema to a fresh database:
  ```bash
  npx prisma db push
  npx prisma generate
  ```
- `npm run build` runs `prisma generate && next build`. `lib/prisma.ts` and `lib/auth.ts` initialize lazily so `next build` succeeds without a live database connection at build time.

## 3. Security & Hardening Notes

- **CSRF & Vercel Origins**: `getAppUrl()` resolves `VERCEL_PROJECT_PRODUCTION_URL` when `VERCEL_ENV === 'production'`, and `getAllowedOrigins()` allows production, branch, and deployment URLs.
- **Session Revocation**: Protected Node API routes (`/api/audit-logs`, `/api/passkeys`) pass `verifySession` to `getServerSession()` to check active `Session` records in PostgreSQL.
- **Audit Logging**: `auditLogPlugin` writes with `piiMode: 'masked'` to `AuditLog`.

## 4. Verification & CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every PR and push to `main`:
1. `npx prisma generate`
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`
5. `npm run build`

## 5. Rollback Procedure

If a production deployment exhibits 5xx errors or auth regressions:
1. Promote the previous healthy Vercel deployment (`vercel rollback` or Vercel Dashboard -> Deployments -> Promote to Production).
2. Check runtime logs for missing `AUTH_SECRET`, `DATABASE_URL`, or `SMTP_HOST` configuration errors.
