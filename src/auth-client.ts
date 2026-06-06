import { KeyraOAuthError, KeyraTimeoutError } from "./errors.js";
import { formatKeyraApiError } from "./formatApiError.js";

type VerifyMode = "auto" | "popup" | "redirect";

export type KeyraAuthConfig = {
  domain?: string;
  clientId: string;
  redirectUri: string;
  scope?: string;
  timeoutMs?: number;
};

export type KeyraVerifyResult = {
  accessToken: string;
  verificationToken: string;
  user: {
    id: number;
    phone: string;
    fullName: string | null;
    email: string | null;
  } | null;
  expiresIn: number;
  status: "approved";
  method: "popup" | "redirect" | "auto";
};

const SUCCESS_MSG = "KEYRA_AUTH_SUCCESS";
const ERROR_MSG = "KEYRA_AUTH_ERROR";
const STORE_KEY = "keyra_sdk_transient";
const DEFAULT_TIMEOUT_MS = 120_000;

function randomState() {
  return crypto.randomUUID();
}

function encodeBase64Url(data: ArrayBuffer) {
  const bytes = new Uint8Array(data);
  let value = "";
  bytes.forEach((b) => {
    value += String.fromCharCode(b);
  });
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generatePkcePair() {
  const verifier = encodeBase64Url(crypto.getRandomValues(new Uint8Array(32)).buffer);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return {
    verifier,
    challenge: encodeBase64Url(digest),
  };
}

function oauthHttpError(status: number, body: unknown, fallback: string): KeyraOAuthError {
  const formatted = formatKeyraApiError(status, body);
  return new KeyraOAuthError(formatted.message || fallback, {
    status,
    code: formatted.code,
    body,
  });
}

class KeyraAuthClient {
  private readonly config: Required<Pick<KeyraAuthConfig, "domain" | "scope" | "timeoutMs">> &
    Pick<KeyraAuthConfig, "clientId" | "redirectUri">;

  constructor(config: KeyraAuthConfig) {
    this.config = {
      domain: (config.domain ?? "https://auth.keyra.ie").replace(/\/+$/, ""),
      clientId: config.clientId,
      redirectUri: config.redirectUri,
      scope: config.scope ?? "openid profile phone",
      timeoutMs: config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    };
  }

  async verify(options?: { mode?: VerifyMode }) {
    const mode = options?.mode ?? "auto";
    if (mode === "redirect") return this.verifyWithRedirect();
    if (mode === "popup") return this.verifyWithPopup();
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobile) return this.verifyWithRedirect();
    return this.verifyWithPopup();
  }

  async verifyWithPopup() {
    const { authorizeUrl, state, verifier } = await this.startAuthorize("popup");
    const expectedMessageOrigin = new URL(authorizeUrl).origin;
    const popup = window.open(authorizeUrl, "keyra_verify_popup", "width=500,height=720,left=120,top=80");
    if (!popup) {
      throw new KeyraOAuthError("Popup blocked", { code: "popup_blocked" });
    }

    return new Promise<KeyraVerifyResult>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new KeyraTimeoutError("Verification timed out"));
      }, this.config.timeoutMs);
      const closePoll = window.setInterval(() => {
        if (popup.closed) {
          cleanup();
          reject(
            new KeyraOAuthError("Popup closed before verification completed", { code: "popup_closed" }),
          );
        }
      }, 400);

      const cleanup = () => {
        window.clearInterval(closePoll);
        window.clearTimeout(timeout);
        window.removeEventListener("message", onMessage);
      };

      const onMessage = async (event: MessageEvent) => {
        if (expectedMessageOrigin !== event.origin) return;
        const payload = event.data as { type?: string; code?: string; state?: string; error?: string };
        if (payload?.type === ERROR_MSG) {
          cleanup();
          reject(
            new KeyraOAuthError(payload.error || "Verification was denied", { code: "verification_denied" }),
          );
          return;
        }
        if (payload?.type !== SUCCESS_MSG || !payload.code || payload.state !== state) return;
        cleanup();
        try {
          popup.close();
        } catch {
          /* ignore */
        }
        try {
          resolve(await this.exchangeCode(payload.code, verifier, "popup"));
        } catch (err) {
          reject(err);
        }
      };
      window.addEventListener("message", onMessage);
    });
  }

  async verifyWithRedirect() {
    const { authorizeUrl, state, verifier } = await this.startAuthorize("redirect");
    sessionStorage.setItem(STORE_KEY, JSON.stringify({ state, verifier, redirectUri: this.config.redirectUri }));
    window.location.href = authorizeUrl;
  }

  async handleRedirectCallback() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!code || !state || !raw) {
      throw new KeyraOAuthError("Missing OAuth callback state", { code: "callback_state_missing" });
    }
    const stored = JSON.parse(raw) as { state: string; verifier: string };
    if (stored.state !== state) {
      throw new KeyraOAuthError("Invalid OAuth state", { code: "invalid_state" });
    }
    const result = await this.exchangeCode(code, stored.verifier, "redirect");
    sessionStorage.removeItem(STORE_KEY);
    return result;
  }

  private async startAuthorize(mode: VerifyMode) {
    const state = randomState();
    const pkce = await generatePkcePair();
    const res = await fetch(`${this.config.domain}/oauth/authorize/init`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: this.config.clientId,
        redirect_uri: this.config.redirectUri,
        response_type: "code",
        state,
        scope: this.config.scope,
        code_challenge: pkce.challenge,
        code_challenge_method: "S256",
        mode,
      }),
    });
    const json = (await res.json()) as {
      authorize_url?: string;
      error?: string;
      error_description?: string;
      message?: string;
    };
    if (!res.ok || !json.authorize_url) {
      throw oauthHttpError(res.status, json, "Failed to initialize authorization");
    }
    return {
      authorizeUrl: json.authorize_url,
      state,
      verifier: pkce.verifier,
    };
  }

  private async exchangeCode(code: string, verifier: string, method: "popup" | "redirect") {
    const res = await fetch(`${this.config.domain}/oauth/token`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        code,
        client_id: this.config.clientId,
        code_verifier: verifier,
        redirect_uri: this.config.redirectUri,
      }),
    });
    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      user?: KeyraVerifyResult["user"];
      error?: string;
      error_description?: string;
      message?: string;
    };
    if (!res.ok || !json.access_token) {
      throw oauthHttpError(res.status, json, "Token exchange failed");
    }
    return {
      accessToken: json.access_token,
      verificationToken: json.access_token,
      expiresIn: Number(json.expires_in ?? 3600),
      user: json.user ?? null,
      status: "approved" as const,
      method,
    };
  }
}

export function createKeyraAuth(config: KeyraAuthConfig) {
  return new KeyraAuthClient(config);
}

export function createKeyraVerifyClient(config: KeyraAuthConfig) {
  return createKeyraAuth(config);
}
