# LendLoop

**Borrow what you need. Lend what you don't.**

Neighborhood tool-lending board for a Full-Stack take-home at Fluence International, Inc. Neighbors list tools, request loans, approve/decline/return them, and receive automated notifications and overdue reminders via n8n.

## Tech stack

- **Next.js 15 (App Router)** + **TypeScript (strict)** + **Tailwind CSS v4**
- **Clerk** authentication (`ConvexProviderWithClerk`, `convex/auth.config.ts`)
- **Convex** database, queries, mutations, actions, HTTP endpoints
- **n8n** (Docker Compose or Cloud) for automation workflows
- **Vitest** for unit / integration / workflow integrity tests

## Quick start

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. Clerk

1. Create an application at [dashboard.clerk.com](https://dashboard.clerk.com).
2. Copy the publishable + secret keys into `.env.local`.
3. In Clerk → JWT Templates, create a template named **`convex`** (Clerk’s Convex guide).
4. Note your Frontend API URL / issuer domain (e.g. `https://your-app.clerk.accounts.dev`).

### 3. Convex

```bash
npx convex dev
```

This creates a deployment, writes `NEXT_PUBLIC_CONVEX_URL`, and regenerates `convex/_generated/*`.

In the **Convex dashboard → Settings → Environment Variables**, set:

| Variable | Purpose |
| --- | --- |
| `CLERK_JWT_ISSUER_DOMAIN` | Clerk issuer, e.g. `https://your-app.clerk.accounts.dev` |
| `LENDLOOP_HMAC_SECRET` | Shared HMAC secret (`openssl rand -hex 32`) |
| `N8N_REQUEST_WEBHOOK_URL` | e.g. `http://host.docker.internal:5678/webhook/lendloop-request-notification` |

Also copy `CONVEX_SITE_URL` (HTTP Actions URL, `*.convex.site`) into `.env.local` / n8n.

### 4. Promote an admin

**Preferred (durable):** in Clerk → Users → select user → **Public metadata**:

```json
{ "role": "admin" }
```

Sign out/in (or call `ensureUser` again). The sync mutation reads `publicMetadata.role`.

**Alternative:** Convex dashboard → Data → `users` → set `role` to `"admin"`.

### 5. n8n (local)

```bash
# same LENDLOOP_HMAC_SECRET + CONVEX_SITE_URL as Convex
export LENDLOOP_HMAC_SECRET=...
export CONVEX_SITE_URL=https://your-deployment.convex.site
docker compose up -d
```

Open http://localhost:5678 → **Workflows → Import from File** and import:

1. `n8n/workflows/error-handler.json` (activate; note its workflow id/name `lendloop-error-handler`)
2. `n8n/workflows/request-notification.json`
3. `n8n/workflows/overdue-reminders.json`

Set n8n environment variables (`LENDLOOP_HMAC_SECRET`, `CONVEX_SITE_URL`, optional `LENDLOOP_NOTIFICATION_MODE`, `LENDLOOP_ALERT_WEBHOOK_URL`). Activate all three workflows. Point Convex `N8N_REQUEST_WEBHOOK_URL` at the request-notification webhook URL.

### 6. Run the app

```bash
npm run dev
# or separately:
npm run dev:frontend
npm run dev:backend
```

### Verify

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Environment variables

See [`.env.example`](./.env.example) for the full annotated list. Summary:

| Variable | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Public Clerk key |
| `CLERK_SECRET_KEY` | Next.js | Server Clerk key |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex client URL |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Clerk JWT issuer |
| `LENDLOOP_HMAC_SECRET` | Convex + n8n | Shared HMAC secret — never commit |
| `N8N_REQUEST_WEBHOOK_URL` | Convex | Outbound webhook for loan events |
| `CONVEX_SITE_URL` | n8n / local | HTTP Actions base (`*.convex.site`) |
| `LENDLOOP_NOTIFICATION_MODE` | n8n | `mock` (default) / `webhook` / `email` |
| `LENDLOOP_ALERT_WEBHOOK_URL` | n8n | Optional error alerts |

## Architecture

```mermaid
flowchart LR
  Browser["Next.js App Router UI"]
  Clerk["Clerk Auth"]
  Convex["Convex DB + Functions + HTTP"]
  n8n["n8n Workflows"]

  Browser <--> Clerk
  Browser <--> Convex
  Clerk -->|"JWT"| Convex
  Convex -->|"HMAC POST loan events"| n8n
  n8n -->|"HMAC GET overdue loans"| Convex
  n8n -->|"HMAC POST status + idempotency key"| Convex
```

### Module map

| Layer | Location | Responsibility |
| --- | --- | --- |
| Domain | `lib/domain/*` (+ `convex/lib/*` copies) | Loan state machine, borrow validation, idempotency |
| Security | `lib/security/hmac.ts`, `convex/lib/hmac.ts` | HMAC-SHA256, replay window, constant-time compare |
| RBAC | `lib/rbac-guards.ts`, `convex/lib/rbac.ts` | Pure guards + Convex identity derivation |
| Backend | `convex/{users,tools,loans,automation,http}.ts` | Schema, RBAC-enforced API, automation |
| UI | `src/app/*`, `src/components/*` | Public board + authenticated views |
| Automation | `n8n/workflows/*.json` | Notifications, overdue reminders, error handler |

### Loan state machine

```
pending ──owner──► approved ──owner──► returned
   │
   ├──owner──► declined
   └──borrower──► cancelled
```

Transitions are validated in `lib/domain/loanStateMachine.ts` and applied by Convex loan mutations after ownership checks from `ctx.auth.getUserIdentity()` — never from client-supplied `userId` / `role`.

## Security & data minimization

1. **Server-side RBAC** — all mutations/queries call `requireUser` / `assertAdmin` / ownership helpers inside Convex.
2. **Public query projection** — `tools.listPublicAvailable` returns only `_id`, `name`, `category` (no owner PII).
3. **Bidirectional HMAC-SHA256** — payloads are `${timestamp}.${rawBody}` (POST) or `${timestamp}.${METHOD}.${path}` (GET); headers `X-LendLoop-Signature` + `X-LendLoop-Timestamp`; 5-minute replay window; constant-time compare.
4. **Idempotency** — `idempotencyKeys` + unique `automationEvents.idempotencyKey` so n8n retries never duplicate reminders/acks (`overdue-reminder:<loanId>:<YYYY-MM-DD>`).
5. **Secret hygiene** — secrets only in env / n8n credentials; workflow JSON references `$env.*` only.
6. **Input validation** — categories, conditions, ISO dates, `endDate >= startDate`, no self-borrow, no overlap with approved loans.

## Promoting admins

1. Clerk public metadata `{ "role": "admin" }` then re-sync via `users.ensureUser`, **or**
2. Patch `users.role` in the Convex dashboard.

Documented also in `convex/users.ts`.

## What to change for production

- Use production Clerk + Convex deployments and rotate `LENDLOOP_HMAC_SECRET`.
- Terminate TLS everywhere (app, Convex site URL, n8n webhooks); no plain HTTP on the public internet.
- Store secrets in a managed vault (Doppler/AWS SM/GCP SM); schedule key rotation and dual-key verify during rollout.
- Rate-limit Convex HTTP automation routes and n8n webhooks; add IP allowlists if n8n is fixed-egress.
- Observability: Sentry (Next.js + Convex actions) and/or Datadog; alert on HMAC failures and n8n error workflow.
- Audit log for admin actions (remove listing, trusted lender toggles).
- Dead-letter / retry budgets already started via n8n retries + error workflow — wire `LENDLOOP_ALERT_WEBHOOK_URL` to PagerDuty/Slack.
- Retention policy for `automationEvents` / `idempotencyKeys` (e.g. 90-day TTL cron).
- Host n8n behind auth, or use n8n Cloud with credential stores — never expose the editor publicly.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Next.js + Convex in parallel |
| `npm test` | Vitest suite |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production Next.js build (works with placeholder keys) |

## License

Private take-home submission.
