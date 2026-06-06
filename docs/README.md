# @keyra/web-sdk Documentation

**Package:** `@keyra/web-sdk`  
**Audience:** Frontend engineers adding KEYRA verification to SPAs (React, Vue, Vite, etc.).

## 3-minute overview

This SDK runs in the **browser** for OAuth-style verification (popup / redirect). It calls `auth.keyra.ie` with your **publishable** client ID only.

| Flow | In this package? | Secret key location |
|------|------------------|---------------------|
| **OAuth verify** (popup/redirect) | Yes — `createKeyraAuth` | Your server validates token |
| **Partner 2FA** (enroll/challenge QR) | Yes — **proxy only** | Your server (`@keyra/typescript-sdk` or Java SDK) |

Never put `sk_*` in frontend bundles.

## Documentation map

| Section | Purpose |
|---------|---------|
| [Getting started](./getting-started/index.md) | Install, credentials, choose a flow |
| [OAuth](./oauth/index.md) | `createKeyraAuth` popup / redirect |
| [Partner 2FA](./partner-2fa/index.md) | Proxy pattern via your API |
| [Web partner proxy](./integrations/web-partner-proxy.md) | **Required** backend routes |
| [API reference](./api-reference/index.md) | Every export |
| [Architecture](./architecture/index.md) | Browser vs server boundaries |
| [FAQ](./faq.md) | Browser-specific questions |
| [SDK parity](./sdk-parity.md) | vs `@keyra/typescript-sdk` |

## Production checklist

- [ ] Publishable `cp_*` only in frontend env
- [ ] `POST /verify/validate` on **your** server before trusting user
- [ ] Redirect URI matches portal exactly (origin + path)
- [ ] Partner 2FA: proxy routes forward to server SDK with Bearer secret
- [ ] CORS: auth backend allows your SPA origin for `/oauth/*` when using `createKeyraAuth`

## Related SDKs

| SDK | Role |
|-----|------|
| [@keyra/typescript-sdk](../../keyra-server-sdk/docs/README.md) | Node backend + full Partner 2FA |
| [keyra-java-sdk](../../keyra-java-sdk/docs/README.md) | JVM backend + full Partner 2FA |

## Examples

| Example | What it shows |
|---------|----------------|
| [web-partner-proxy](../examples/web-partner-proxy/) | `createKeyraPartner2FA` + Express `/api/keyra` proxy |
| [local-test-app](../examples/local-test-app/) | `createKeyraAuth` OAuth popup |
