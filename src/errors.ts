import { formatKeyraApiError } from "./formatApiError.js";

export class KeyraError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KeyraError";
  }
}

export class KeyraNetworkError extends KeyraError {
  readonly cause: unknown;
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "KeyraNetworkError";
    this.cause = cause;
  }
}

export class KeyraAuthenticationError extends KeyraError {
  constructor(message = "Authentication failed") {
    super(message);
    this.name = "KeyraAuthenticationError";
  }
}

export class KeyraTimeoutError extends KeyraError {
  constructor(message: string) {
    super(message);
    this.name = "KeyraTimeoutError";
  }
}

export class KeyraChallengeExpiredError extends KeyraError {
  constructor(message = "Challenge expired") {
    super(message);
    this.name = "KeyraChallengeExpiredError";
  }
}

export class KeyraChallengeDeniedError extends KeyraError {
  constructor(message = "Challenge denied") {
    super(message);
    this.name = "KeyraChallengeDeniedError";
  }
}

export class KeyraEnrollmentExpiredError extends KeyraError {
  constructor(message = "Enrollment expired") {
    super(message);
    this.name = "KeyraEnrollmentExpiredError";
  }
}

export class KeyraEnrollmentCancelledError extends KeyraError {
  constructor(message = "Enrollment cancelled") {
    super(message);
    this.name = "KeyraEnrollmentCancelledError";
  }
}

export class KeyraEnrollmentFailedError extends KeyraError {
  constructor(message = "Enrollment failed") {
    super(message);
    this.name = "KeyraEnrollmentFailedError";
  }
}

export class KeyraIdentityError extends KeyraError {
  constructor(message: string) {
    super(message);
    this.name = "KeyraIdentityError";
  }
}

export class KeyraServerError extends KeyraError {
  readonly status: number;
  readonly body: unknown;
  readonly code?: string;

  constructor(status: number, body: unknown) {
    const formatted = formatKeyraApiError(status, body);
    super(formatted.message);
    this.name = "KeyraServerError";
    this.status = status;
    this.body = body;
    this.code = formatted.code;
  }
}

export class KeyraOAuthError extends KeyraError {
  readonly status?: number;
  readonly code?: string;
  readonly body?: unknown;

  constructor(message: string, opts: { status?: number; code?: string; body?: unknown } = {}) {
    super(message);
    this.name = "KeyraOAuthError";
    this.status = opts.status;
    this.code = opts.code;
    this.body = opts.body;
  }
}

export class KeyraPartner2FABrowserError extends KeyraError {
  constructor() {
    super(
      "Partner 2FA requires a secret API key. Use createKeyraPartner2FA({ proxyBaseUrl }) " +
        "pointing at your backend that wraps @keyra/typescript-sdk, or use @keyra/typescript-sdk on the server.",
    );
    this.name = "KeyraPartner2FABrowserError";
  }
}
