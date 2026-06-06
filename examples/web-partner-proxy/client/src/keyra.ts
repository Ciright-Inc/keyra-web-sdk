import { createKeyraPartner2FA } from "@keyra/web-sdk";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3002";

export const apiBase = API;
export const keyra = createKeyraPartner2FA({
  proxyBaseUrl: `${API}/api/keyra`,
  credentials: "include",
});

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data === "object" && data && "message" in data
        ? String((data as { message: string }).message)
        : `Request failed (${res.status})`,
    );
  }
  return data as T;
}
