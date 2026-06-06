# Web Partner 2FA proxy (required backend routes)

`createKeyraPartner2FA` in `@keyra/web-sdk` **never** calls KEYRA with your secret key. It calls **your API** at `proxyBaseUrl`; your API must forward to KEYRA using `@keyra/typescript-sdk` or `keyra-java-sdk`.

## Architecture

```mermaid
sequenceDiagram
  participant SPA as SPA (@keyra/web-sdk)
  participant API as Your API
  participant SDK as server-sdk / Java SDK
  participant KEYRA as auth.keyra.ie

  SPA->>API: POST /v1/identities/status { externalUserId }
  Note over API: Session auth — user must be logged in
  API->>SDK: get2FAStatus(externalUserId)
  SDK->>KEYRA: Bearer clientId:clientSecret
  KEYRA-->>SDK: IdentityStatus
  SDK-->>API: response
  API-->>SPA: JSON (no secrets)
```

## Configure the browser

```ts
import { createKeyraPartner2FA } from "@keyra/web-sdk";

const keyra = createKeyraPartner2FA({
  proxyBaseUrl: "https://yourapi.com/api/keyra",
  credentials: "include", // send your session cookie
});
```

## Required proxy routes

Implement these on your API. Paths are relative to `proxyBaseUrl` (the web SDK concatenates `proxyBaseUrl + path`).

| Method | Proxy path (browser calls) | Your handler | Forward to KEYRA via server SDK |
|--------|----------------------------|--------------|-------------------------------|
| `POST` | `/v1/identities/status` | Authenticate session | `get2FAStatus(externalUserId)` |
| `POST` | `/v1/identities/enroll` | Authenticate session | `enable2FA(externalUserId, { returnUrl })` |
| `GET` | `/v1/identities/enroll/:enrollmentId/status` | Authenticate session | `pollEnrollment(enrollmentId)` |
| `POST` | `/v1/auth/challenge` | Authenticate session | `startAuthentication(externalUserId, { nonce, returnUrl })` |
| `GET` | `/v1/auth/challenge/:challengeId` | Authenticate session | `pollChallenge(challengeId)` |
| `POST` | `/v1/auth/challenge/:challengeId/consume` | Authenticate session | `consumeChallenge(challengeId, verificationToken)` |
| `POST` | `/v1/identities/disable` | Admin / self-service policy | `disable2FA(externalUserId)` |
| `POST` | `/v1/identities/recovery/initiate` | Authenticate session | `recoverIdentity(externalUserId)` |
| `POST` | `/v1/identities/recovery/codes` | Authenticate session | `generateRecoveryCodes(externalUserId)` |

### Browser request body shape

The web SDK sends minimal JSON (no `projectId`, no secrets):

```json
// POST /v1/identities/status
{ "externalUserId": "user-42" }

// POST /v1/identities/enroll
{ "externalUserId": "user-42", "returnUrl": "https://yourapp.com/done" }

// POST /v1/auth/challenge
{ "externalUserId": "user-42", "nonce": "optional", "returnUrl": "https://..." }

// POST /v1/auth/challenge/:id/consume
{ "verificationToken": "vt_..." }
```

### Server handler responsibilities

1. **Authenticate** the caller (session cookie, JWT) — derive `externalUserId` from your user record when possible instead of trusting client-supplied ids blindly.
2. **Add** `projectId` from env (server SDK config already includes it).
3. **Call** `createKeyraPartner2FA` on the server.
4. **Return** SDK JSON to the browser unchanged (status, `qrCode`, `challengeId`, etc.).

## Express example (sketch)

```ts
import express from "express";
import { createKeyraPartner2FA } from "@keyra/typescript-sdk";

const keyra = createKeyraPartner2FA({
  baseUrl: process.env.KEYRA_BASE_URL!,
  projectId: process.env.KEYRA_PROJECT_ID!,
  clientId: process.env.KEYRA_CLIENT_ID!,
  clientSecret: process.env.KEYRA_CLIENT_SECRET!,
});

const router = express.Router();

router.post("/v1/identities/status", requireLogin, async (req, res) => {
  const externalUserId = req.user.id; // prefer server-derived id
  const status = await keyra.get2FAStatus(externalUserId);
  res.json({ ...status, enabled: status.enrolled });
});

router.post("/v1/identities/enroll", requireLogin, async (req, res) => {
  const externalUserId = req.user.id;
  const session = await keyra.enable2FA(externalUserId, {
    returnUrl: req.body.returnUrl,
  });
  res.json(session);
});

router.get("/v1/identities/enroll/:enrollmentId/status", requireLogin, async (req, res) => {
  const result = await keyra.pollEnrollment(req.params.enrollmentId);
  res.json(result);
});

router.post("/v1/auth/challenge", requireLogin, async (req, res) => {
  const externalUserId = req.user.id;
  const challenge = await keyra.startAuthentication(externalUserId, {
    nonce: req.body.nonce,
    returnUrl: req.body.returnUrl,
  });
  res.json(challenge);
});

router.get("/v1/auth/challenge/:challengeId", requireLogin, async (req, res) => {
  const result = await keyra.pollChallenge(req.params.challengeId);
  res.json(result);
});

router.post("/v1/auth/challenge/:challengeId/consume", requireLogin, async (req, res) => {
  const result = await keyra.consumeChallenge(
    req.params.challengeId,
    req.body.verificationToken,
  );
  // Create YOUR session here
  res.json(result);
});

app.use("/api/keyra", router);
```

Reference implementations:

- **[web-partner-proxy](../../examples/web-partner-proxy/)** — full Express proxy + Vite SPA using `createKeyraPartner2FA`
- [partner-email-login](../../keyra-server-sdk/examples/partner-email-login/) — server-sdk custom `/auth/*` routes (no web-sdk)

## CORS and cookies

| Concern | Guidance |
|---------|----------|
| SPA origin | Allow `credentials` from your frontend origin on `/api/keyra/*` |
| Session | Use `HttpOnly` session cookies; `credentials: "include"` on `createKeyraPartner2FA` |
| CSRF | Protect state-changing proxy routes (SameSite cookies + CSRF token if cross-site) |

## What not to expose

| Never return to browser | Keep on server |
|-------------------------|----------------|
| `KEYRA_CLIENT_SECRET` | `sk_*` |
| Raw Bearer header | `projectId` if you treat it as sensitive |
| Other users' `externalUserId` | Admin-only disable/recovery without authz checks |

## JVM proxy

Same routes in Spring — use `KeyraSdk.createKeyraPartner2FA`. See [keyra-java-sdk Partner 2FA](../../keyra-java-sdk/docs/partner-2fa/index.md).

## Related

- [Partner 2FA (browser)](../partner-2fa/index.md)
- [server-sdk integrations](../../keyra-server-sdk/docs/integrations/index.md)
