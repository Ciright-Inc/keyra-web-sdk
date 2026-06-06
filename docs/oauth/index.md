# OAuth / Authorize–Verify (browser)

`createKeyraAuth` runs the verification UI flow in the browser: PKCE, popup or redirect, token exchange against `auth.keyra.ie`. Your **server must still validate** the result.

## When to use

- Post-login step-up in an SPA.
- You are OK with publishable `client_id` in frontend config.
- You have a backend endpoint for `/verify/validate`.

## Setup

```ts
import { createKeyraAuth } from "@keyra/web-sdk";

const keyra = createKeyraAuth({
  domain: "https://auth.keyra.ie",
  clientId: "cp_test_xxxxxxxx",
  redirectUri: "https://yourapp.com/callback",
});
```

Register `redirectUri` **exactly** in the developer portal.

## Flow

```mermaid
sequenceDiagram
  participant SPA
  participant Auth as auth.keyra.ie
  participant GS as get-started UI
  participant API as Your API

  SPA->>Auth: POST /oauth/authorize/init (PKCE)
  Auth-->>SPA: authorize_url
  SPA->>GS: popup or redirect
  GS-->>SPA: code + state
  SPA->>Auth: POST /oauth/token
  Auth-->>SPA: access_token
  SPA->>API: POST /validate { verificationToken }
  API->>Auth: POST /verify/validate
  API-->>SPA: session OK
```

## Methods

| Method | Use |
|--------|-----|
| `verifyWithPopup()` | Desktop; listens for `postMessage` (`KEYRA_AUTH_SUCCESS`) |
| `verifyWithRedirect()` | Full navigation; state in `sessionStorage` |
| `handleRedirectCallback()` | On `/callback` route after redirect |
| `verify({ mode })` | `auto` picks popup vs redirect by user agent |

### What the SDK calls

| Step | HTTP |
|------|------|
| Start | `POST {domain}/oauth/authorize/init` |
| Token | `POST {domain}/oauth/token` |

Advanced: `createKeyraServer` uses `POST /verify/start` instead of authorize/init — for custom server-driven UX. Most apps use `createKeyraAuth`.

## Server validation (required)

```ts
// Your API route — Node example with server-sdk
import { createKeyraServer } from "@keyra/typescript-sdk";

const keyra = createKeyraServer({ baseUrl: process.env.KEYRA_AUTH_BACKEND_URL! });

app.post("/api/keyra/validate", async (req, res) => {
  const { verificationToken } = req.body;
  const result = await keyra.validateVerification({
    verification_token: verificationToken,
    client_id: process.env.KEYRA_PUBLISHABLE_CLIENT_ID!,
  });
  if (!result.valid) return res.status(401).json(result);
  req.session.keyraVerified = true;
  res.json({ ok: true });
});
```

Mark the user verified only when `valid === true`.

## PKCE in the browser

`createKeyraAuth` generates PKCE internally. The verifier stays in memory (`sessionStorage` for redirect mode). **Do not** send the verifier to your server unless you implement server-side token exchange yourself.

If you need server-stored PKCE (highest assurance), use [@keyra/typescript-sdk](../../keyra-server-sdk/docs/oauth/index.md) on the API and only open `authorize_url` from your backend.

### Standalone PKCE

```ts
import { generatePkce } from "@keyra/web-sdk";

const pkce = await generatePkce();
// Use with createKeyraServer().createVerification(...)
```

## Common errors

| Symptom | Fix |
|---------|-----|
| Popup blocked | `verifyWithRedirect()` |
| `Failed to initialize authorization` | Check publishable `clientId`, redirect URI, CORS |
| `Token exchange failed` | Redirect URI must match portal |
| `invalid_grant` on server | Never use secret client id on validate |

## Related

- [Quick start](../getting-started/quickstart-oauth.md)
- [server-sdk OAuth](../../keyra-server-sdk/docs/oauth/index.md)
- [Architecture](../architecture/index.md)
