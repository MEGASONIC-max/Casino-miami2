# CasinoMiami — source package

This ZIP intentionally has **no enclosing project directory**. The landing page includes its CSS inline as a fallback, so the visual styling does not depend on GitHub Pages successfully resolving a separate stylesheet. `styles.css` is also included as the editable standalone stylesheet. Extract it and the files will appear directly in the destination folder (`index.html`, `styles.css`, `main.js`, `server.js`, etc.).

## Important status

This is a secure-oriented application foundation and responsive front-end, **not a live or production-ready gambling service**. It does not accept wagers, move money, create game sessions, show odds, invent balances, or fabricate winners. Those features are deliberately unavailable until the operator supplies jurisdictional approvals, provider contracts and documented APIs, payment rules, and the Stars economic model.

### Implemented in this package
- Responsive CasinoMiami landing page and visual system.
- Express API foundation, security headers, CORS allowlist, rate limiting, secure session cookie configuration and CSRF token check.
- PostgreSQL schema for users, verification tokens and audit events.
- Password hashing, email verification flow (requires SMTP), verified-account login and session logout.
- Role check on admin audit endpoint.
- Provider adapter boundaries that fail closed.
- Automated provider fail-closed tests.

### Unavailable or blocked
- Real casino catalogue/game launch: no approved casino provider, contract, API docs or credentials.
- Sports fixtures, live events, odds, bet placement and settlement: no licensed sportsbook provider/API.
- Stars wallet, deposits, withdrawals, ledger and payouts: Stars legal/economic model and payment provider are undefined.
- Promotions, 50% bet-back, Crown Race, leaderboard, free spins and jackpot: no approved terms, rules, authoritative data source or claim backend.
- Password recovery: recovery-token workflow and SMTP delivery need final configuration.
- KYC/AML, age checks, geolocation, self-exclusion and responsible-gambling controls: jurisdiction and compliant services/rules not supplied.
- Support contact and admin account provisioning: operator-controlled details and secure provisioning policy not supplied.

## Requirements and local setup

- Node.js 20+
- PostgreSQL 14+
- An SMTP service for registration verification
- A supported deployment host with HTTPS and secret management

1. Extract the ZIP into an empty directory.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and set `DATABASE_URL`, a random `SESSION_SECRET` of at least 32 characters, `PUBLIC_ORIGIN`, `CORS_ORIGIN`, and cookie/proxy settings.
4. Create the database and apply the schema: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f schema.sql`
5. Configure SMTP variables to enable registration and email verification.
6. Run tests: `npm test`
7. Start: `npm start`
8. Open `http://localhost:3000`.

The server deliberately exits if PostgreSQL cannot be initialized. Use HTTPS in production and set `SESSION_COOKIE_SECURE=true`, `TRUST_PROXY=true` only when correctly behind a trusted reverse proxy. Set `NODE_ENV=production`.

## Environment variables

See `.env.example`. It contains variable names only. Never commit `.env`. Rotate secrets after exposure. Use a secrets manager in production. Restrict database credentials and provider credentials to the minimum required permissions.

## Provider integration requirements

Before implementing a provider adapter, obtain:
- Signed operator agreement and written authorization for the target jurisdiction.
- Official API documentation, test environment, credentials and permitted IP/origin configuration.
- Authentication/signature specification, launch/session lifecycle, callback/webhook schemas, retry rules, idempotency and settlement semantics.
- Provider-supported game/event identifiers, timestamps, currency/credit model, limits and mobile requirements.
- A documented reconciliation and incident process.

Implement and test the official protocol in `provider.js`. Verify signatures, timestamps, replay protection and idempotency server-side. Never put provider secrets in browser code. Keep the UI disabled until the real integration passes end-to-end tests.

## Stars and payment decisions required

The operator must define whether Stars are purchased, redeemable, promotional-only or otherwise restricted; their value and conversion rules; expiration/refund policy; withdrawal eligibility; tax/accounting treatment; limits; and user disclosures. Obtain legal review before creating wallet or wagering tables. Any ledger must be append-only and balanced, with atomic transactions and immutable provider references. Payment callbacks must be signature-verified and replay-protected. Never trust client balances, stakes, odds or payout calculations.

## Security, operations and deployment checklist

- Complete a jurisdiction-specific legal and licensing review before enabling gambling functions.
- Add tested KYC/AML, age assurance, geolocation, exclusion, limits and responsible-play workflows as legally required.
- Configure TLS, strict CORS origins, secure cookies, CSRF protection, rate limits and monitoring.
- Add database backups, restore drills, migrations, retention policies, alerting and incident response.
- Review dependency vulnerabilities and run security testing before launch.
- Provision admin accounts through a separate audited process; do not promote users through client APIs.
- Add password recovery with single-use, hashed, short-lived tokens and email enumeration protections.
- Add automated tests for registration, login, authorization, CSRF, rate limiting, audit trails, database concurrency, ledger idempotency, provider signatures, stale odds and settlement.

## API summary

- `GET /api/health` — service and integration readiness flags.
- `GET /api/csrf` — obtains a session CSRF token.
- `POST /api/auth/register` — SMTP-gated account creation and verification email.
- `GET /api/auth/verify?token=...` — consumes a one-time email verification token.
- `POST /api/auth/login` — verified account login.
- `POST /api/auth/logout` — session logout.
- `GET /api/me` — authenticated account metadata; Stars balance intentionally null.
- `GET /api/games` and `GET /api/sports/events` — fail closed without implemented authorized providers.
- `POST /api/games/:gameId/launch` — authenticated, currently unavailable.
- `POST /api/sports/bets` — deliberately disabled.
- `GET /api/admin/audit` — admin-only audit listing.

All state-changing `/api` requests require `x-csrf-token` obtained from `GET /api/csrf`. This package is a starting point for a formal security review, not a certification.
