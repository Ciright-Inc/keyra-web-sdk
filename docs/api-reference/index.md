# @keyra/web-sdk — API Reference

Browser SDK for KEYRA. **Publishable credentials only** in the bundle; Partner 2FA calls go to **your proxy** with session cookies.

## Installation

```bash
npm install @keyra/web-sdk
```

```ts
import {
  createKeyraAuth,
  createKeyraVerifyClient,
  createKeyraServer,
  createKeyraPartner2FA,
  generatePkce,
} from "@keyra/web-sdk";
```

---

## OAuth / verify (browser-native)

### `createKeyraAuth(config)` / `createKeyraVerifyClient(config)`

Alias exports — same client.

| Config field | Type | Required | Description |
|--------------|------|----------|-------------|
| `clientId` | `string` | Yes | Publishable `cp_*` |
| `redirectUri` | `string` | Yes | Registered callback (same origin) |
| `domain` | `string` | No | Auth API origin; default `https://auth.keyra.ie` |
| `scope` | `string` | No | Default `openid profile phone` |
| `timeoutMs` | `number` | No | Popup wait; default `120_000` |

| Method | Description | Calls auth backend |
|--------|-------------|-------------------|
| `verify({ mode? })` | `auto` \| `popup` \| `redirect` | `POST /oauth/authorize/init`, `POST /oauth/token` |
| `verifyWithPopup()` | Popup + `postMessage` callback | Same |
| `verifyWithRedirect()` | Stores PKCE in `sessionStorage`, navigates | Same |
| `handleRedirectCallback()` | Completes redirect on `/callback` | `POST /oauth/token` |

**Returns `KeyraVerifyResult`:**

| Field | Type |
|-------|------|
| `verificationToken` | `string` |
| `accessToken` | `string` |
| `user` | `{ id, phone, fullName, email } \| null` |
| `expiresIn` | `number` |
| `status` | `"approved"` |
| `method` | `"popup" \| "redirect" \| "auto"` |

> **Production:** Always validate `verificationToken` on your server. This SDK does not call `/verify/validate`.

---

## OAuth / verify (server-style HTTP client in browser)

### `createKeyraServer(config)`

Thin client for `/verify/start`, `/oauth/token`, `/oauth/userinfo`, `/verify/validate` — use when **your** SPA talks to auth backend directly for custom UX (advanced). Prefer `createKeyraAuth` for standard popup/redirect.

| Config | Type |
|--------|------|
| `baseUrl` | `string` |
| `timeoutMs` | `number` optional |

| Method | HTTP |
|--------|------|
| `createVerification(input)` | `POST /verify/start` |
| `exchangeAuthorizationCode(input)` | `POST /oauth/token` |
| `getOAuthUserInfo(accessToken)` | `GET /oauth/userinfo` |
| `validateVerification(input)` | `POST /verify/validate` |

**Do not** call `validateVerification` from production browser bundles if it exposes trust decisions — run validation on your API.

### `generatePkce()`

Async PKCE pair for custom flows:

```ts
const { codeVerifier, codeChallenge, codeChallengeMethod } = await generatePkce();
```

Matches `@keyra/typescript-sdk` `generatePkce()` (S256).

---

## Partner 2FA (proxy)

### `createKeyraPartner2FA(config)`

| Config | Type | Required |
|--------|------|----------|
| `proxyBaseUrl` | `string` | Yes — your API origin (e.g. `https://api.example.com/keyra`) |
| `fetchImpl` | `typeof fetch` | No |
| `credentials` | `RequestCredentials` | No — default `"include"` |

All methods call **`${proxyBaseUrl}/...`** — never KEYRA auth directly.

| Method | Proxy path | Upstream (your server → KEYRA) |
|--------|------------|--------------------------------|
| `get2FAStatus(externalUserId)` | `POST /v1/identities/status` | `POST /v1/identities/status` |
| `enable2FA(id, { returnUrl? })` | `POST /v1/identities/enroll` | `POST /v1/identities/enroll` |
| `pollEnrollment(enrollmentId)` | `GET /v1/identities/enroll/:id/status` | Same |
| `waitForEnrollment(id, opts?)` | Polls proxy | Poll loop |
| `startAuthentication(id, { nonce?, returnUrl? })` | `POST /v1/auth/challenge` | Same |
| `pollChallenge(challengeId)` | `GET /v1/auth/challenge/:id` | Same |
| `waitForChallengeApproval(id, opts?)` | Polls proxy | Poll loop |
| `consumeChallenge(id, token)` | `POST /v1/auth/challenge/:id/consume` | Same |
| `disable2FA(externalUserId, { reason? })` | `POST /v1/identities/disable` | Identity disable |
| `recoverIdentity(externalUserId)` | `POST /v1/identities/recovery/initiate` | Recovery |
| `generateRecoveryCodes(externalUserId)` | `POST /v1/identities/recovery/codes` | Recovery codes |

Proxy request bodies use **`externalUserId`** only — your server adds `projectId` and Bearer secret.

See [web-partner-proxy.md](../integrations/web-partner-proxy.md).

---

## Errors

| Class | Domain |
|-------|--------|
| `KeyraPartner2FABrowserError` | Missing `proxyBaseUrl` |
| `KeyraEnrollmentExpiredError` | Enrollment terminal |
| `KeyraEnrollmentCancelledError` | User cancelled |
| `KeyraEnrollmentFailedError` | Failed enrollment |
| `KeyraChallengeDeniedError` | User declined |
| `KeyraChallengeExpiredError` | Challenge expired |
| `KeyraTimeoutError` | `waitFor*` or popup verification timeout |
| `KeyraIdentityError` | Admin ops with no active identity |
| `KeyraNetworkError` | Fetch timeout or network failure in `keyraJson` |
| `KeyraServerError` | HTTP errors (`code`, `message`, `status`, `body`) from proxy or `createKeyraServer` |
| `KeyraOAuthError` | `createKeyraAuth` popup/redirect/callback failures (`code`, optional `status`, `body`) |

---

## Parity vs `@keyra/typescript-sdk`

| server-sdk | web-sdk |
|------------|---------|
| `createKeyraPartner2FA` (direct to KEYRA) | `createKeyraPartner2FA` (proxy to **your** API) |
| `createKeyraServer` | `createKeyraServer` + `createKeyraAuth` |
| `generatePkce()` sync | `generatePkce()` async |

Details: [sdk-parity.md](../sdk-parity.md)

---

## Related

- [OAuth guide](../oauth/index.md)
- [Partner 2FA](../partner-2fa/index.md)
- Package README: [../../README.md](../../README.md)
