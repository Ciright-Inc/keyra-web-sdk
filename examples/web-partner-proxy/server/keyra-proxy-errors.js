import {
  KeyraAuthenticationError,
  KeyraChallengeDeniedError,
  KeyraChallengeExpiredError,
  KeyraEnrollmentCancelledError,
  KeyraEnrollmentExpiredError,
  KeyraEnrollmentFailedError,
  KeyraIdentityError,
  KeyraNetworkError,
  KeyraServerError,
  KeyraTimeoutError,
} from "@keyra/typescript-sdk";

/** Map SDK errors to stable HTTP JSON for browser / API clients. */
export function formatKeyraProxyError(err) {
  if (err instanceof KeyraAuthenticationError) {
    return { status: 401, error: "invalid_client", message: err.message };
  }
  if (err instanceof KeyraChallengeDeniedError) {
    return { status: 403, error: "challenge_denied", message: err.message };
  }
  if (err instanceof KeyraChallengeExpiredError) {
    return { status: 410, error: "challenge_expired", message: err.message };
  }
  if (err instanceof KeyraEnrollmentExpiredError) {
    return { status: 410, error: "enrollment_expired", message: err.message };
  }
  if (err instanceof KeyraEnrollmentCancelledError) {
    return { status: 409, error: "enrollment_cancelled", message: err.message };
  }
  if (err instanceof KeyraEnrollmentFailedError) {
    return { status: 409, error: "enrollment_failed", message: err.message };
  }
  if (err instanceof KeyraIdentityError) {
    return { status: 409, error: "no_identity", message: err.message };
  }
  if (err instanceof KeyraTimeoutError) {
    return { status: 408, error: "timeout", message: err.message };
  }
  if (err instanceof KeyraNetworkError) {
    return { status: 502, error: "network_error", message: err.message };
  }
  if (err instanceof KeyraServerError) {
    const body = err.body && typeof err.body === "object" ? err.body : {};
    return {
      status: err.status,
      error: err.code ?? body.error ?? "keyra_error",
      message: err.message ?? body.message ?? "KEYRA request failed",
    };
  }
  return {
    status: 500,
    error: "server_error",
    message: err instanceof Error ? err.message : "Request failed",
  };
}

export function sendKeyraProxyError(res, err) {
  const { status, error, message } = formatKeyraProxyError(err);
  res.status(status >= 400 && status < 600 ? status : 500).json({ error, message });
}
