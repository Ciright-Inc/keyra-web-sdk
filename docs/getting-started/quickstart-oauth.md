# OAuth verify — 5 minute quick start (browser)

**Audience:** SPA developers using KEYRA popup/redirect after your login.

## 1. Install & create client

```ts
import { createKeyraAuth } from "@keyra/web-sdk";

const keyra = createKeyraAuth({
  domain: "https://auth.keyra.ie",
  clientId: import.meta.env.VITE_KEYRA_CLIENT_ID,       // publishable cp_*
  redirectUri: import.meta.env.VITE_KEYRA_REDIRECT_URI, // must match portal
});
```

## 2. Verify after your login

```ts
// Popup (desktop-friendly)
const result = await keyra.verifyWithPopup();

// Or auto: popup on desktop, redirect on mobile
const result = await keyra.verify();

// Send token to YOUR server — do not trust browser-only
await fetch("/api/keyra/validate", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ verificationToken: result.verificationToken }),
});
```

## 3. Redirect mode

```ts
// On login success:
await keyra.verifyWithRedirect();

// On /callback route:
const result = await keyra.handleRedirectCallback();
await fetch("/api/keyra/validate", { /* same as above */ });
```

## 4. Backend validate (required)

Your API must call `POST /verify/validate` with publishable `client_id` — see [OAuth guide](../oauth/index.md#server-validation-required).

Full flow: [OAuth](../oauth/index.md) · Demo: `examples/local-test-app`
