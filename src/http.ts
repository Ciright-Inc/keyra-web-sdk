import { KeyraError, KeyraNetworkError, KeyraServerError } from "./errors.js";

export async function keyraJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<T> {
  const { timeoutMs = 30_000, fetchImpl = fetch, ...fetchInit } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { ...fetchInit, signal: controller.signal });
    const text = await res.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    if (!res.ok) {
      throw new KeyraServerError(res.status, body);
    }
    return body as T;
  } catch (err) {
    if (err instanceof KeyraError) {
      throw err;
    }
    if (err instanceof Error && (err.name === "AbortError" || err.message.includes("aborted"))) {
      throw new KeyraNetworkError("Keyra request timed out", err);
    }
    if (err instanceof TypeError) {
      throw new KeyraNetworkError("Keyra network error", err);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
