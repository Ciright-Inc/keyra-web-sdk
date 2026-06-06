# Frequently asked questions (@keyra/web-sdk)

Browser-focused answers. See [server-sdk FAQ](../../keyra-server-sdk/docs/faq.md) for backend depth.

---

### 1. What is @keyra/web-sdk?

A browser package for KEYRA **OAuth verify** (`createKeyraAuth`) and **Partner 2FA** via your API proxy (`createKeyraPartner2FA`).

### 2. Can I put my secret key in `.env` for Vite?

**No.** Only publishable `cp_*` belongs in frontend env. Secret `sk_*` stays on your API.

### 3. Do I need a backend?

**OAuth:** strongly yes — call `/verify/validate` on your server before trusting the user.  
**Partner 2FA:** mandatory — implement [proxy routes](./integrations/web-partner-proxy.md).

### 4. What is the difference between `createKeyraAuth` and `createKeyraServer`?

`createKeyraAuth` — complete popup/redirect UX + token exchange.  
`createKeyraServer` — low-level HTTP to verify/OAuth endpoints for custom UI.

### 5. Why does `createKeyraAuth` use `/oauth/authorize/init` not `/verify/start`?

Browser-optimized path with `credentials: "include"` for KEYRA session cookies on the auth domain. Server apps often use `/verify/start` via server-sdk.

### 6. Is `verificationToken` the same as `accessToken`?

In `createKeyraAuth` results, both are set to the access token from `/oauth/token`. Send either to your validate endpoint — your server should call `/verify/validate`.

### 7. What if the popup is blocked?

Use `verifyWithRedirect()` and a `/callback` route with `handleRedirectCallback()`.

### 8. Where is PKCE stored for redirect mode?

`sessionStorage` under key `keyra_sdk_transient` until callback completes.

### 9. Can I use this SDK in Next.js App Router?

Yes in **client components** only (`"use client"`). Never import Partner proxy config into Server Components with secrets.

### 10. Does Partner 2FA work without `@keyra/typescript-sdk`?

Your API must forward to KEYRA with secret credentials — server-sdk or Java SDK are the supported implementations.

### 11. Why do I get 404 on `/v1/identities/status`?

You have not mounted proxy routes at `proxyBaseUrl`. See [web-partner-proxy.md](./integrations/web-partner-proxy.md).

### 12. Should the SPA call `waitForEnrollment` or poll?

For UX, prefer `pollEnrollment` on an interval with cancel UI. `waitForEnrollment` is fine for demos.

### 13. What is `credentials: "include"` for?

Sends your API session cookie to the Partner proxy. Required when auth is cookie-based.

### 14. Can I use Bearer JWT instead of cookies?

Yes — set `fetchImpl` to attach `Authorization` headers on each proxy call, and implement matching auth on your API.

### 15. What CORS headers does KEYRA need for OAuth?

Your auth backend must allow your SPA origin on `/oauth/authorize/init` and `/oauth/token` when the browser calls them directly.

### 16. What is `KEYRA_AUTH_SUCCESS` postMessage?

Popup completion signal from get-started; `createKeyraAuth` listens for it. Do not spoof origins — SDK checks `event.origin`.

### 17. Can I validate the token only in the browser with `createKeyraServer`?

Technically yes; **not recommended** for production trust decisions — users can bypass client checks.

### 18. What is `createKeyraVerifyClient`?

Alias for `createKeyraAuth` — same instance and methods.

### 19. How do I test locally?

Run `examples/local-test-app`, register `http://localhost:5173/callback` in the portal, use publishable test client id.

### 20. Does web-sdk support React Native?

Not directly — use WebView + redirect flow or native app calling your API (no secret in app).

### 21. What errors extend `KeyraError`?

Enrollment/challenge terminal errors and `KeyraTimeoutError` — same semantics as server-sdk for proxy responses.

### 22. Why `KeyraPartner2FABrowserError`?

Thrown when `proxyBaseUrl` is missing — prevents accidental direct KEYRA calls without a secret.

### 23. Can I use Partner 2FA and OAuth in one SPA?

Yes — different user journeys. Use separate env vars and do not mix credentials.

### 24. What redirect URI should I register for Partner `returnUrl`?

Same **origin** as your portal callback URL; path can differ per [server-sdk return URL guide](../../keyra-server-sdk/docs/partner-2fa/return-url.md).

### 25. How does this relate to Auth0 / Firebase?

KEYRA is post-login verification — keep your IdP; add KEYRA as a step-up layer.

### 26. Is `generatePkce` async?

Yes — uses Web Crypto `subtle.digest`. Await it before `createVerification`.

### 27. What package size impact?

Tree-shake unused exports; Partner proxy adds no KEYRA secret weight — only `fetch` wrappers.

### 28. Where is the full method list?

[API reference](./api-reference/index.md)

### 29. Who maintains parity with server-sdk?

Method names track `@keyra/typescript-sdk` releases — see [sdk-parity.md](./sdk-parity.md).

### 30. What demo should I copy for Partner 2FA?

[partner-email-login](../../keyra-server-sdk/examples/partner-email-login/) — replace direct SDK in React with `createKeyraPartner2FA` pointing at the Express routes.
