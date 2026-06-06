import {
  KeyraChallengeDeniedError,
  KeyraChallengeExpiredError,
  KeyraEnrollmentCancelledError,
  KeyraEnrollmentExpiredError,
  KeyraEnrollmentFailedError,
  KeyraIdentityError,
  KeyraPartner2FABrowserError,
  KeyraTimeoutError,
} from "./errors.js";
import { keyraJson } from "./http.js";
import type {
  ChallengePollResult,
  ChallengeSession,
  ConsumeChallengeResult,
  EnrollmentPollResult,
  EnrollmentSession,
  IdentityStatus,
  KeyraPartnerProxyConfig,
  RecoveryCodesResult,
  RecoverySession,
} from "./types.js";

function normalizeEnrollmentTerminal(
  r: EnrollmentPollResult,
): EnrollmentPollResult["terminal"] {
  const s = String(r.status ?? "").toLowerCase();
  if (s === "completed") return "COMPLETED";
  if (s === "expired") return "EXPIRED";
  if (s === "cancelled") return "CANCELLED";
  const ident = String(r.identityStatus ?? "").toLowerCase();
  if (ident === "revoked" || ident === "suspended") return "FAILED";
  return undefined;
}

function enrichEnrollmentPoll(r: EnrollmentPollResult): EnrollmentPollResult {
  const terminal = normalizeEnrollmentTerminal(r);
  return terminal ? { ...r, terminal } : r;
}

function enrichEnrollmentSession(
  s: Omit<EnrollmentSession, "qrCode"> & { qrCode?: string },
): EnrollmentSession {
  return { ...s, qrCode: s.enrollmentUrl ?? s.qrCode ?? "" };
}

function enrichChallengeSession(
  s: Omit<ChallengeSession, "qrCode"> & { qrCode?: string },
): ChallengeSession {
  return { ...s, qrCode: s.challengeUrl ?? s.qrCode ?? "" };
}

function enrichIdentity(status: IdentityStatus): IdentityStatus {
  return { ...status, enabled: status.enrolled ?? status.enabled };
}

/**
 * Partner 2FA in the browser via **your backend proxy** (secret key stays on server).
 *
 * Your API should forward to KEYRA using `@keyra/typescript-sdk` or `keyra-java-sdk`.
 * See docs/integrations/web-partner-proxy.md.
 */
export class KeyraPartner2FA {
  private readonly base: string;
  private readonly fetchImpl: typeof fetch;
  private readonly credentials: RequestCredentials;

  constructor(config: KeyraPartnerProxyConfig) {
    if (!config.proxyBaseUrl?.trim()) {
      throw new KeyraPartner2FABrowserError();
    }
    this.base = config.proxyBaseUrl.replace(/\/+$/, "");
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.credentials = config.credentials ?? "include";
  }

  private request<T>(path: string, init: RequestInit = {}): Promise<T> {
    return keyraJson<T>(`${this.base}${path}`, {
      ...init,
      credentials: this.credentials,
      fetchImpl: this.fetchImpl,
    } as RequestInit & { fetchImpl?: typeof fetch });
  }

  get2FAStatus(externalUserId: string): Promise<IdentityStatus> {
    return this.request<IdentityStatus>("/v1/identities/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ externalUserId }),
    }).then(enrichIdentity);
  }

  enable2FA(externalUserId: string, opts: { returnUrl?: string } = {}): Promise<EnrollmentSession> {
    return this.request<Omit<EnrollmentSession, "qrCode">>("/v1/identities/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ externalUserId, returnUrl: opts.returnUrl }),
    }).then(enrichEnrollmentSession);
  }

  pollEnrollment(enrollmentId: string): Promise<EnrollmentPollResult> {
    return this.request<EnrollmentPollResult>(
      `/v1/identities/enroll/${encodeURIComponent(enrollmentId)}/status`,
    ).then((r) => enrichEnrollmentPoll({ ...r, enrollmentId }));
  }

  async waitForEnrollment(
    enrollmentId: string,
    opts: { timeoutMs?: number; intervalMs?: number } = {},
  ): Promise<EnrollmentPollResult> {
    const timeoutMs = opts.timeoutMs ?? 600_000;
    const intervalMs = opts.intervalMs ?? 1500;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const result = await this.pollEnrollment(enrollmentId);
      if (result.terminal === "COMPLETED") return result;
      if (result.terminal === "EXPIRED") throw new KeyraEnrollmentExpiredError();
      if (result.terminal === "CANCELLED") throw new KeyraEnrollmentCancelledError();
      if (result.terminal === "FAILED") throw new KeyraEnrollmentFailedError();
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    throw new KeyraTimeoutError("Enrollment timed out");
  }

  startAuthentication(
    externalUserId: string,
    opts: { nonce?: string; returnUrl?: string } = {},
  ): Promise<ChallengeSession> {
    return this.request<Omit<ChallengeSession, "qrCode">>("/v1/auth/challenge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        externalUserId,
        nonce: opts.nonce,
        returnUrl: opts.returnUrl,
      }),
    }).then(enrichChallengeSession);
  }

  pollChallenge(challengeId: string): Promise<ChallengePollResult> {
    return this.request<ChallengePollResult>(
      `/v1/auth/challenge/${encodeURIComponent(challengeId)}`,
    );
  }

  async waitForChallengeApproval(
    challengeId: string,
    opts: { timeoutMs?: number; intervalMs?: number } = {},
  ): Promise<ChallengePollResult> {
    const timeoutMs = opts.timeoutMs ?? 120_000;
    const intervalMs = opts.intervalMs ?? 1500;
    const deadline = Date.now() + timeoutMs;
    let pollAfterMs = intervalMs;
    while (Date.now() < deadline) {
      const result = await this.pollChallenge(challengeId);
      pollAfterMs = result.pollAfterMs ?? intervalMs;
      if (result.status === "approved" && result.verificationToken) return result;
      if (result.status === "denied") throw new KeyraChallengeDeniedError();
      if (result.status === "expired") throw new KeyraChallengeExpiredError();
      await new Promise((r) => setTimeout(r, pollAfterMs));
    }
    throw new KeyraTimeoutError("Challenge approval timed out");
  }

  consumeChallenge(challengeId: string, verificationToken: string): Promise<ConsumeChallengeResult> {
    return this.request<ConsumeChallengeResult>(
      `/v1/auth/challenge/${encodeURIComponent(challengeId)}/consume`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationToken }),
      },
    );
  }

  disable2FA(externalUserId: string, _opts: { reason?: string } = {}): Promise<void> {
    return this.get2FAStatus(externalUserId).then(async (status) => {
      if (!status.identityId) throw new KeyraIdentityError("No identity to disable");
      await this.request<void>(`/v1/identities/${encodeURIComponent(status.identityId)}/disable`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: _opts.reason }),
      });
    });
  }

  recoverIdentity(externalUserId: string): Promise<RecoverySession> {
    return this.get2FAStatus(externalUserId).then((status) => {
      if (!status.identityId) throw new KeyraIdentityError("No active identity");
      return this.request<RecoverySession>(
        `/v1/identities/${encodeURIComponent(status.identityId)}/recovery/initiate`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) },
      );
    });
  }

  generateRecoveryCodes(externalUserId: string): Promise<RecoveryCodesResult> {
    return this.get2FAStatus(externalUserId).then((status) => {
      if (!status.identityId) throw new KeyraIdentityError("No active identity");
      return this.request<RecoveryCodesResult>(
        `/v1/identities/${encodeURIComponent(status.identityId)}/recovery/codes`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) },
      );
    });
  }
}

export function createKeyraPartner2FA(config: KeyraPartnerProxyConfig): KeyraPartner2FA {
  return new KeyraPartner2FA(config);
}
