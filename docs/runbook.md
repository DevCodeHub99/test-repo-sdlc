# Operational Runbook & Maintenance Backlog — Auth Portal Pilot (Option B)

## 1. Live Environment Overview

| Item | Value |
|---|---|
| **Production URL** | https://test-repo-sdlc.vercel.app/ |
| **Vercel Project** | `test-repo-sdlc` (`prj_7fVZKFACJ6RpFZUBxnGYcuuOytvT`) |
| **Initial Production Deployment** | `dpl_G5QbAadMYgrZXeAS7CMKKdZTeGVS` (`main` @ `bd46c21b173861bf182a1a7d540f0ce53b6ac3e7`) |
| **Stack** | Next.js App Router + `@custom-auth/core`, `@custom-auth/nextjs`, `@custom-auth/react` |
| **Persistence & Email** | `MemoryAdapter` + `InMemoryRateLimitStore` + `ConsoleEmailAdapter` (Zero-DB Pilot) |

> **Zero-DB Pilot Caveat:** `MemoryAdapter` and `InMemoryRateLimitStore` store state in-memory per serverless/edge instance. Cold starts, redeployments, or traffic across multiple instances reset registered users, sessions, verification/reset tokens, and rate-limit counters.

---

## 2. Environment Variables (Vercel & Local)

| Variable | Required | Where Configured | Notes |
|---|---|---|---|
| `AUTH_SECRET` | Yes (Production) | Vercel Project Settings (`production` & `preview`, sensitive) | Minimum 32 random characters (`openssl rand -base64 32`). Used to sign session tokens. |
| `NEXT_PUBLIC_APP_URL` | Optional on Vercel | `.env.local` locally; omitted on Vercel | When omitted on Vercel, `lib/env.ts` resolves `https://$VERCEL_URL` automatically; falls back to `http://localhost:3000` locally. |

---

## 3. Inspecting Verification & Password-Reset Links (`ConsoleEmailAdapter`)

Because the Zero-DB Pilot uses `ConsoleEmailAdapter`, no outbound emails are sent. Verification and password-reset URLs are written to server stdout logs.

1. Open the **Vercel Dashboard** → `test-repo-sdlc` → **Logs** (or **Deployments** → `dpl_G5QbAadMYgrZXeAS7CMKKdZTeGVS` → **Runtime Logs**), or stream logs via CLI:
   ```bash
   vercel logs https://test-repo-sdlc.vercel.app
   ```
2. Filter for `[custom-auth][Email Verification]` or `[custom-auth][Password Reset]` log entries.
3. Copy the generated `/verify-email?token=...` or `/reset-password?token=...` link from the log entry and open it in the browser (while the same warm serverless instance is active).

---

## 4. Health Checks & Rollback Procedure

### Quick Smoke Checks
- **Public route (`200`):** `curl -I https://test-repo-sdlc.vercel.app/login` → expects `HTTP 200`.
- **Protected route guard (`302`):** `curl -I https://test-repo-sdlc.vercel.app/dashboard` → expects `HTTP 302` with `Location: /login?callbackUrl=%2Fdashboard`.

### Rollback
If a production release introduces regressions:

1. **CLI Rollback (fastest):**
   ```bash
   vercel rollback
   ```
   Or target a specific previous `READY` deployment:
   ```bash
   vercel rollback <previous-deployment-id-or-url>
   ```
2. **Vercel Dashboard:** Open **Deployments**, select the last known-good `READY` deployment, and choose **Promote to Production** / **Redeploy**.
3. **Post-Rollback Note:** Rolling back replaces active serverless instances and clears all in-memory `MemoryAdapter` users and sessions. Re-run the smoke checks above after promotion.

---

## 5. Hardening & Maintenance Backlog (G4 / G5 / G6 Follow-Ups)

Non-blocking items recorded during G4 Code Review, G5 QA Testing, and G6 Security Review to resolve before real-user production rollout:

| ID | Priority | Source | Action Item | Target Files |
|---|---|---|---|---|
| **BL-1** | High | Reviewer WARN 1 (G4/G6) | Fail fast on startup if `AUTH_SECRET` is missing or empty when `NODE_ENV === 'production'` (currently `getAuthSecret()` returns `''`). | `lib/env.ts`, `lib/auth.ts` |
| **BL-2** | High | Reviewer WARN 2 (G4/G6) | Replace `MemoryAdapter` with a shared database/Redis store (e.g., Option A: Prisma + Postgres/SQLite) and pass `verifySession` into `withAuth` in `middleware.ts` before multi-instance production use so revoked sessions cannot load `/dashboard` HTML. | `lib/auth.ts`, `middleware.ts` |
| **BL-3** | Medium | QA Test Gaps (G5) | Add automated tests for expired email-verification and password-reset tokens, plus UI integration tests for `/verify-email`, `/forgot-password`, `/reset-password`, and `/dashboard` session revocation. | `tests/` |
