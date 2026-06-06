# Architecture overview (web SDK)

`@keyra/web-sdk` sits in the **browser trust zone** — publishable credentials only. Partner 2FA secrets never enter the bundle.

## Trust zones

```text
┌─────────────────────────────────────────────────────────────┐
│ Browser (this SDK)                                          │
│  • createKeyraAuth → auth.keyra.ie (publishable cp_*)       │
│  • createKeyraPartner2FA → YOUR proxy only                  │
└───────────────────────────┬─────────────────────────────────┘
                            │ session cookie / JWT
┌───────────────────────────▼─────────────────────────────────┐
│ Your API (@keyra/typescript-sdk / keyra-java-sdk)               │
│  • Bearer clientId:clientSecret → KEYRA Partner APIs        │
│  • POST /verify/validate for OAuth trust decision           │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│ auth.keyra.ie + get-started UI                              │
└─────────────────────────────────────────────────────────────┘
```

## OAuth (browser-led)

Canonical diagrams: [server-sdk OAuth flow](../../keyra-server-sdk/docs/architecture/oauth-flow.md)

Difference: web SDK performs authorize/init + token exchange **in the browser**; server-sdk keeps PKCE verifier server-side. Both require **server** `validateVerification`.

## Partner 2FA (proxy-led)

Canonical diagrams: [server-sdk enrollment](../../keyra-server-sdk/docs/architecture/enrollment-flow.md) · [verification](../../keyra-server-sdk/docs/architecture/verification-flow.md)

The SPA leg replaces direct SDK calls with `fetch(proxyBaseUrl + '/v1/...')`.

## Recommended production pattern (Partner)

```text
SPA: show QR + poll GET /api/keyra/v1/auth/challenge/:id every 1.5s
API: pollChallenge on server-sdk (short request)
SPA: on approved → POST consume (API sets session)
```

Avoid `waitForChallengeApproval` blocking UI for two minutes without cancel affordance — use `pollChallenge` in `setInterval` with cleanup.

## Related

- [server-sdk architecture hub](../../keyra-server-sdk/docs/architecture/index.md)
- [Web partner proxy](../integrations/web-partner-proxy.md)
- [SDK parity](../sdk-parity.md)
