# Web Partner 2FA proxy example

Demonstrates **`@keyra/web-sdk`** in the browser with a **backend proxy** so your KEYRA client secret never ships to the client.

| Process | Port | Role |
|---------|------|------|
| `npm run dev:api` | 3002 | Express — session login + `/api/keyra/v1/*` proxy |
| `npm run dev:spa` | 5174 | Vite React SPA — `createKeyraPartner2FA({ proxyBaseUrl })` |

## Quick start

```bash
cd keyra-web-sdk/examples/web-partner-proxy
cp .env.example .env
# Fill KEYRA_PROJECT_ID, KEYRA_CLIENT_ID, KEYRA_CLIENT_SECRET
# Point KEYRA_BASE_URL at your auth session (e.g. http://127.0.0.1:4000)
npm install
npm run dev
```

Open http://localhost:5174 — sign in as `demo@example.com` / `password`, scan the QR on your phone.

## What to copy into your app

1. **`server/proxy-router.js`** — mount at `/api/keyra` (or your prefix). Maps browser paths to `@keyra/typescript-sdk`.
2. **`server/middleware.js`** — bind `externalUserId` to the logged-in user; do not trust arbitrary client ids.
3. **Browser** — `createKeyraPartner2FA({ proxyBaseUrl: "https://yourapi.com/api/keyra", credentials: "include" })`.

Full route table: [docs/integrations/web-partner-proxy.md](../../docs/integrations/web-partner-proxy.md).

## Environment

| Variable | Description |
|----------|-------------|
| `KEYRA_BASE_URL` | Auth session / KEYRA API base |
| `KEYRA_PROJECT_ID` | Developer project id |
| `KEYRA_CLIENT_ID` / `KEYRA_CLIENT_SECRET` | Partner credentials (server only) |
| `APP_RETURN_URL` | Optional return URL after phone approve (must match project callback origin) |
| `CLIENT_ORIGIN` | CORS origin for the Vite app (default `http://localhost:5174`) |

## Related examples

- [partner-email-login](../../../keyra-server-sdk/examples/partner-email-login/) — same flow using `@keyra/typescript-sdk` only (custom `/auth/*` routes).
- [get-started-simsecure](../../../get-started-simsecure/) — hosted challenge UI for end users.
