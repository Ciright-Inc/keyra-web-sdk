# SDK parity: web vs server

`@keyra/web-sdk` exposes the **same method names** as `@keyra/typescript-sdk` where possible, but **different transport boundaries**.

## Summary table

| Export | server-sdk | web-sdk |
|--------|------------|---------|
| `createKeyraPartner2FA` | Direct to KEYRA with secret Bearer | HTTP to **your proxy** only |
| `createKeyraServer` | Server-side verify/OAuth HTTP | Same HTTP methods; callable in browser (advanced) |
| `createKeyraAuth` | N/A (use server routes) | Primary browser OAuth UX |
| `generatePkce` | Sync | Async (`crypto.subtle`) |

## Partner 2FA

| Aspect | server-sdk | web-sdk |
|--------|------------|---------|
| Config | `baseUrl`, `projectId`, `clientId`, `clientSecret` | `proxyBaseUrl`, optional `fetchImpl` |
| Auth to KEYRA | `Authorization: Bearer id:secret` | None — your API adds Bearer |
| `get2FAStatus` | `POST /v1/identities/status` + `projectId` in body | `POST {proxy}/v1/identities/status` with `{ externalUserId }` only |
| Enrollment OTP | get-started (public) | Same |
| Missing config error | `KeyraAuthenticationError` | `KeyraPartner2FABrowserError` if no `proxyBaseUrl` |

**Rule:** If you import `createKeyraPartner2FA` from web-sdk without implementing [proxy routes](./integrations/web-partner-proxy.md), integration will fail with 404 or 401 from your API.

## OAuth / verify

| Aspect | server-sdk | web-sdk `createKeyraAuth` |
|--------|------------|---------------------------|
| Start flow | `POST /verify/start` via `createVerification` | `POST /oauth/authorize/init` |
| PKCE verifier storage | Server session (recommended) | Memory / `sessionStorage` |
| Token exchange | Server | Browser (`POST /oauth/token`) |
| Trust decision | `validateVerification` on server | **You** must add server `validateVerification` |
| Popup UX | You build or use web-sdk | Built-in `verifyWithPopup` |

### When to use which OAuth path

| Choose | When |
|--------|------|
| `createKeyraAuth` | Fastest SPA integration; publishable in frontend OK |
| `createKeyraServer` in browser | Custom UI; you accept browser calls to `/verify/start` |
| server-sdk only | Maximum control; PKCE never in browser; same as Java `KeyraOAuthServer` |

## Method-level parity (Partner)

All methods on `KeyraPartner2FA` class exist in both packages:

`get2FAStatus`, `enable2FA`, `pollEnrollment`, `waitForEnrollment`, `startAuthentication`, `pollChallenge`, `waitForChallengeApproval`, `consumeChallenge`, `disable2FA`, `recoverIdentity`, `generateRecoveryCodes`

Option shapes differ slightly (TypeScript optional objects vs web-sdk positional `externalUserId` on some calls) — see [api-reference](./api-reference/index.md).

## Method-level parity (OAuth HTTP)

| server-sdk `createKeyraServer` | web-sdk |
|--------------------------------|---------|
| `createVerification` | `createKeyraServer().createVerification` |
| `exchangeAuthorizationCode` | `createKeyraServer().exchangeAuthorizationCode` OR inside `createKeyraAuth` |
| `getOAuthUserInfo` | `createKeyraServer().getOAuthUserInfo` |
| `validateVerification` | `createKeyraServer().validateVerification` — **use on server in production** |

## Error parity

| Scenario | server-sdk | web-sdk |
|----------|------------|---------|
| HTTP API failure | `KeyraServerError` with `code` | `KeyraServerError` (from proxy or direct HTTP) |
| Network timeout | `KeyraNetworkError` | `KeyraNetworkError` |
| OAuth popup/redirect | — | `KeyraOAuthError`, `KeyraTimeoutError` |
| No identity | `KeyraIdentityError` | `KeyraIdentityError` |
| Missing proxy config | `KeyraAuthenticationError` (bad key) | `KeyraPartner2FABrowserError` |

Your proxy should forward `{ error, message }` and the original HTTP status — see `examples/web-partner-proxy/server/keyra-proxy-errors.js`.

## Java

JVM apps should use [keyra-java-sdk](../keyra-java-sdk/docs/sdk-parity.md) on the API tier, web-sdk only in the SPA tier.

## Related

- [server-sdk API reference](../../keyra-server-sdk/docs/api-reference/index.md)
- [web API reference](./api-reference/index.md)
