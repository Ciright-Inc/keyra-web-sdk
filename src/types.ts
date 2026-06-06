export type PkcePair = {
  codeVerifier: string;
  codeChallenge: string;
  codeChallengeMethod: "S256";
};

export type KeyraServerClientConfig = {
  baseUrl: string;
  timeoutMs?: number;
};

export type CreateVerificationInput = {
  client_id: string;
  redirect_uri: string;
  state: string;
  code_challenge: string;
  code_challenge_method: "S256";
  response_type?: "code";
  mode?: "auto" | "popup" | "redirect";
  scope?: string;
};

export type CreateVerificationResponse = {
  verification_id: string;
  status: string;
  authorize_url: string;
  expires_in: number;
};

export type ExchangeAuthorizationCodeInput = {
  code: string;
  code_verifier: string;
  redirect_uri: string;
  client_id: string;
};

export type TokenExchangeResponse = {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  user?: Record<string, unknown> | null;
};

export type ValidateVerificationInput = {
  verification_token: string;
  client_id?: string;
};

export type ValidateVerificationResponse = {
  valid: boolean;
  verification_id?: string;
  client_id?: string;
  expires_at?: string;
  user?: Record<string, unknown> | null;
  error?: string;
};

export type KeyraPartnerProxyConfig = {
  /** Your API origin that proxies Partner 2FA (wraps server-sdk with secret key). */
  proxyBaseUrl: string;
  fetchImpl?: typeof fetch;
  credentials?: RequestCredentials;
};

export type IdentityStatus = {
  enrolled: boolean;
  enabled: boolean;
  identityId: string | null;
  status: string;
  factors: Array<{ type: string; verifiedAt?: string }>;
  enrolledAt?: string | null;
};

export type EnrollmentSession = {
  identityId: string;
  enrollmentId: string;
  status: string;
  expiresIn: number;
  enrollmentUrl: string;
  qrCode: string;
  pollUrl: string;
};

export type EnrollmentPollResult = {
  enrollmentId?: string;
  status: string;
  identityId: string;
  identityStatus: string;
  completedAt?: string | null;
  terminal?: "COMPLETED" | "EXPIRED" | "FAILED" | "CANCELLED";
};

export type ChallengeSession = {
  challengeId: string;
  status: string;
  expiresIn: number;
  challengeUrl: string;
  returnUrl?: string;
  qrCode: string;
  pollAfterMs: number;
};

export type ChallengePollResult = {
  challengeId: string;
  status: string;
  identityId?: string;
  approvedAt?: string;
  expiresAt?: string;
  verificationToken?: string;
  pollAfterMs?: number;
};

export type ConsumeChallengeResult = {
  consumed: boolean;
  challengeId: string;
  identityId: string | null;
};

export type RecoverySession = {
  recoverySessionId: string;
  recoveryUrl: string;
  expiresIn: number;
};

export type RecoveryCodesResult = {
  identityId: string;
  codes: string[];
};
