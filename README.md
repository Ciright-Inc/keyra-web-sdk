# @keyra/web-sdk

Browser SDK for KEYRA **OAuth verify** (popup/redirect) and **Partner 2FA** (via your API proxy).

**Full documentation:** [docs/README.md](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/README.md)

---

## 30-second decision tree

```text
Which integration do I need?

I already have login and show enrollment/challenge QR myself
  → Partner 2FA (proxy)
     createKeyraPartner2FA({ proxyBaseUrl }) → YOUR API → server/Java SDK

I want KEYRA to host the verification UI after login
  → OAuth (browser)
     createKeyraAuth → validate token on YOUR server
```

| Integration | Browser entry | Secret key | Docs |
|-------------|---------------|------------|------|
| **OAuth verify** | `createKeyraAuth` | Server only (`/verify/validate`) | [OAuth](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/oauth/index.md) |
| **Partner 2FA** | `createKeyraPartner2FA` | Server only (proxy routes) | [Partner 2FA](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/partner-2fa/index.md) |

Always **validate verification on your server** — this SDK does not establish server-side trust by itself.

**Pattern:** SPA → this SDK → `auth.keyra.ie` (OAuth) or SPA → your API → server/Java SDK (Partner).

---

## 1. Install

```bash
npm install git+https://github.com/Ciright-Inc/keyra-web-sdk.git
```

---

## 2. Credentials

From [developer.keyra.ie](https://developer.keyra.ie):

| Use in the browser | Never put in frontend |
|--------------------|------------------------|
| **Publishable client ID** (`cp_test_…`) as `clientId` | Secret client ID |
| **Redirect URI** (same origin + portal match) | Secret key (`sk_…`) |

On your **backend** for `POST /verify/validate`, use the same publishable ID in server env — not `sk_*`.

---

## 3. Setup

```ts
import { createKeyraAuth } from "@keyra/web-sdk";

const keyra = createKeyraAuth({
  domain: "https://auth.keyra.ie",
  clientId: "cp_test_xxxxxxxx",              // publishable only
  redirectUri: "https://yourapp.com/callback",
});
```

---

## 4. Verify (popup)

Run after your normal login:

```ts
const result = await keyra.verifyWithPopup();
// result.verificationToken — send to your API

await fetch("/api/keyra/validate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify({ verificationToken: result.verificationToken }),
});
```

Other modes:

```ts
await keyra.verify();                 // popup on desktop, redirect on mobile
await keyra.verifyWithRedirect();     // on /callback:
const result = await keyra.handleRedirectCallback();
```

---

## 5. Backend validate (required)

```ts
// Your API — not in the browser bundle for production
await fetch(`${AUTH_URL}/verify/validate`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    verification_token: verificationToken,
    client_id: process.env.KEYRA_PUBLISHABLE_CLIENT_ID,
  }),
});
```

Mark the user verified only when `valid: true`.

---

## 6. Run the demo

```bash
cd examples/local-test-app
npm install
npm run dev
```

Open the Vite URL (e.g. http://localhost:5173). Enter **publishable** client ID and a **same-origin** callback like `http://localhost:5173/callback` (register it in the portal).

---

## API

| Method | Use |
|--------|-----|
| `createKeyraAuth(config)` | Create client |
| `verifyWithPopup()` | Popup flow |
| `verifyWithRedirect()` | Full-page redirect |
| `handleRedirectCallback()` | Finish redirect on `/callback` |
| `verify({ mode?: "auto" \| "popup" \| "redirect" })` | Convenience |

Returns `KeyraVerifyResult`: `verificationToken`, `accessToken`, `user`, `expiresIn`.

---

## Common issues

| Issue | Fix |
|-------|-----|
| Popup blocked | Use `verifyWithRedirect()` |
| `Failed to initialize authorization` | Check publishable `clientId`, redirect URI, CORS |
| `Token exchange failed` | Redirect URI must match portal exactly |
| `invalid_grant` (server) | Never use secret client ID — publishable only |

---

## Partner 2FA

Partner 2FA **is** in this package — as a **browser client to your backend proxy**, not a direct KEYRA client.

- Your SPA calls `createKeyraPartner2FA({ proxyBaseUrl })`
- Your backend proxy forwards to KEYRA using `@keyra/typescript-sdk` (Node) or `keyra-java-sdk` (JVM)
- get-started hosts the phone OTP + approval UI

### SDK enrollment support

| SDK | Enrollment |
|-----|------------|
| @keyra/web-sdk | **No** — use server or Java SDK on your API |
| @keyra/typescript-sdk | **Yes** — full enroll + poll |
| keyra-java-sdk | **Yes** — full enroll + poll |

This browser SDK still exposes the same Partner 2FA method names (typed), but they call **your proxy**:

`get2FAStatus`, `enable2FA`, `pollEnrollment`, `waitForEnrollment`, `startAuthentication`, `pollChallenge`, `waitForChallengeApproval`, `consumeChallenge`, `disable2FA`, `recoverIdentity`, `generateRecoveryCodes`

See: [Partner 2FA docs](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/partner-2fa/index.md) and [web-partner-proxy](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/integrations/web-partner-proxy.md).

### Enrollment flow (how your app fits together)

```mermaid
sequenceDiagram
  participant SPA as Your SPA
  participant API as Your backend
  participant SDK as server or Java SDK
  participant GS as get-started

  SPA->>API: Login success
  API->>SDK: enable2FA(externalUserId)
  SDK-->>API: enrollmentId, enrollmentUrl
  API-->>SPA: qrCode URL or image
  SPA->>GS: User scans QR (new tab or phone)
  GS->>GS: Phone + OTP on /enroll/:token
  loop SPA polls your API
    SPA->>API: GET /auth/enrollment/:id
    API->>SDK: pollEnrollment
  end
  API-->>SPA: completed
```

| Layer | Responsibility |
|-------|----------------|
| **Your backend** | `enable2FA`, `pollEnrollment` / `waitForEnrollment` |
| **Your SPA** | Display QR; poll **your** routes only (no `clientSecret`) |
| **get-started** | Public enroll: phone, OTP, `simsecure_session` cookie |

Full enroll steps and status codes: [@keyra/typescript-sdk — Enrollment flow](https://github.com/Ciright-Inc/keyra-typescript-sdk/blob/main/README.md#enrollment-flow-first-time-setup).

Examples:

- [web-partner-proxy](https://github.com/Ciright-Inc/keyra-web-sdk/tree/main/examples/web-partner-proxy) — Express `/api/keyra` proxy + React SPA using `createKeyraPartner2FA`
- [partner-email-login](https://github.com/Ciright-Inc/keyra-typescript-sdk/tree/main/examples/partner-email-login) — same flow with `@keyra/typescript-sdk` custom routes only

---

## Links

- [Documentation hub](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/README.md) — getting started, API reference, proxy guide  
- [Server SDK](https://github.com/Ciright-Inc/keyra-typescript-sdk/blob/main/docs/README.md) — authorize/verify + Partner 2FA (Node)  
- [Java SDK](https://github.com/Ciright-Inc/keyra-java-sdk/blob/main/docs/README.md) — JVM equivalent  
- [SDK parity vs server-sdk](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/docs/sdk-parity.md)  
- [Demo README](https://github.com/Ciright-Inc/keyra-web-sdk/blob/main/examples/local-test-app/README.md)

MIT
