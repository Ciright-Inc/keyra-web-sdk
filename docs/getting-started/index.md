# Getting started

**Audience:** Frontend developers  
**Goal:** Add KEYRA verification to an SPA in under 30 minutes.

## Decision tree

```text
Which integration do I need?

I already have login and show my own QR (enroll + approve)
  → Partner 2FA (browser)
     • createKeyraPartner2FA({ proxyBaseUrl }) → YOUR API
     • YOU implement proxy routes (secret key on server)
     • See integrations/web-partner-proxy.md

I want KEYRA to host the verification UI after login
  → OAuth (browser)
     • createKeyraAuth({ clientId, redirectUri })
     • YOU validate token on server
```

## Prerequisites

1. [KEYRA Developer Portal](https://developer.keyra.ie) — publishable client ID, callback URL.
2. Auth backend reachable (`https://auth.keyra.ie` or local).
3. Node.js 18+ for build tooling.

## Install

```bash
npm install @keyra/web-sdk
# or
npm install git+https://github.com/Ciright-Inc/keyra-web-sdk.git
```

## Environment (frontend)

```bash
VITE_KEYRA_DOMAIN=https://auth.keyra.ie
VITE_KEYRA_CLIENT_ID=cp_test_xxxxxxxx    # publishable only
VITE_KEYRA_REDIRECT_URI=https://yourapp.com/callback
```

For Partner 2FA proxy:

```bash
VITE_KEYRA_PROXY_BASE_URL=https://yourapi.com/api/keyra
```

## Next steps

| Path | Guide |
|------|-------|
| OAuth verify | [Quick start: OAuth](./quickstart-oauth.md) |
| Partner 2FA | [Partner 2FA](../partner-2fa/index.md) + [proxy routes](../integrations/web-partner-proxy.md) |
| Server-side OAuth | [server-sdk OAuth](../../keyra-server-sdk/docs/oauth/index.md) |
