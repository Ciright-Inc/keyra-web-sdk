import { keyraJson } from "./http.js";
import type {
  CreateVerificationInput,
  CreateVerificationResponse,
  ExchangeAuthorizationCodeInput,
  KeyraServerClientConfig,
  PkcePair,
  TokenExchangeResponse,
  ValidateVerificationInput,
  ValidateVerificationResponse,
} from "./types.js";

async function sha256Challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const bytes = new Uint8Array(digest);
  let value = "";
  bytes.forEach((b) => {
    value += String.fromCharCode(b);
  });
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** PKCE (async in browser — matches server-sdk `generatePkce`). */
export async function generatePkce(): Promise<PkcePair> {
  const codeVerifier = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const codeChallenge = await sha256Challenge(codeVerifier);
  return { codeVerifier, codeChallenge, codeChallengeMethod: "S256" };
}

export function createKeyraServer(config: KeyraServerClientConfig) {
  const base = config.baseUrl.replace(/\/+$/, "");
  const timeoutMs = config.timeoutMs ?? 30_000;

  return {
    createVerification(input: CreateVerificationInput) {
      return keyraJson<CreateVerificationResponse>(`${base}/verify/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        timeoutMs,
      });
    },

    exchangeAuthorizationCode(input: ExchangeAuthorizationCodeInput) {
      return keyraJson<TokenExchangeResponse>(`${base}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "authorization_code",
          code: input.code,
          code_verifier: input.code_verifier,
          redirect_uri: input.redirect_uri,
          client_id: input.client_id,
        }),
        timeoutMs,
      });
    },

    getOAuthUserInfo(accessToken: string) {
      return keyraJson<Record<string, unknown>>(`${base}/oauth/userinfo`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        timeoutMs,
      });
    },

    validateVerification(input: ValidateVerificationInput) {
      return keyraJson<ValidateVerificationResponse>(`${base}/verify/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        timeoutMs,
      });
    },
  };
}
