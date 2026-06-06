# Partner 2FA (browser proxy pattern)

Partner 2FA in `@keyra/web-sdk` is a **typed HTTP client to your backend**, not a direct KEYRA client. Secret credentials stay on the server; the SPA only sees QR URLs and poll status.

## When to use

- You have existing login in a SPA.
- You want enroll + challenge UX in the browser.
- You already run (or will run) `@keyra/typescript-sdk` or `keyra-java-sdk` on your API.

## When not to use

- Greenfield backend-only integration → use server SDK directly, SPA polls your routes without importing `createKeyraPartner2FA`.
- No backend → you cannot integrate Partner 2FA safely.

## Setup

```ts
import { createKeyraPartner2FA } from "@keyra/web-sdk";

const keyra = createKeyraPartner2FA({
  proxyBaseUrl: import.meta.env.VITE_KEYRA_PROXY_BASE_URL,
  credentials: "include",
});
```

**Before this works**, implement proxy routes: [web-partner-proxy.md](../integrations/web-partner-proxy.md).

## Enrollment (SPA)

```ts
const status = await keyra.get2FAStatus(externalUserId);
if (!status.enabled) {
  const enrollment = await keyra.enable2FA(externalUserId, {
    returnUrl: `${window.location.origin}/enroll-done`,
  });

  showQr(enrollment.qrCode); // URL string

  // Prefer polling your proxy from UI timer — not blocking wait in UI thread for 10 min
  const done = await keyra.waitForEnrollment(enrollment.enrollmentId, {
    timeoutMs: 600_000,
    intervalMs: 1500,
  });

  if (done.terminal !== "COMPLETED") throw new Error(done.status);
}
```

For production SPAs, call `pollEnrollment` on an interval from React `useEffect` instead of `waitForEnrollment` in the main thread if you need cancellation UX.

## Verification (return login)

```ts
const challenge = await keyra.startAuthentication(externalUserId, {
  returnUrl: `${window.location.origin}/auth/keyra-verify`,
});

showQr(challenge.qrCode);

const approved = await keyra.waitForChallengeApproval(challenge.challengeId, {
  timeoutMs: 120_000,
});

await keyra.consumeChallenge(challenge.challengeId, approved.verificationToken!);
// Your proxy should set session cookie on consume
```

## Proxy vs server SDK

| Layer | Responsibility |
|-------|----------------|
| **SPA (`@keyra/web-sdk`)** | Display QR; poll proxy; never see `sk_*` |
| **Your API** | Session auth; forward to KEYRA with secret |
| **get-started** | Phone OTP, approve UI, cookies |

## Difference from OAuth in this package

| | Partner 2FA (proxy) | OAuth (`createKeyraAuth`) |
|--|---------------------|---------------------------|
| Credentials | Secret on server | Publishable in browser |
| QR source | Your app encodes `qrCode` from API | KEYRA authorize UI |
| Trust decision | `consumeChallenge` on server | `/verify/validate` on server |

## Related

- [Required proxy routes](../integrations/web-partner-proxy.md)
- [API reference](../api-reference/index.md#createkeyrapartner2faconfig)
- [server-sdk Partner 2FA](../../keyra-server-sdk/docs/partner-2fa/index.md)
