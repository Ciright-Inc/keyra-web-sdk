import { createKeyraAuth } from "@keyra/web-sdk";
import "./styles.css";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Missing app root");

app.innerHTML = `<div id="page"></div>`;
const pageNode = document.querySelector<HTMLElement>("#page");
if (!pageNode) throw new Error("Missing page container");
const pageEl: HTMLElement = pageNode;

const STORAGE_KEYS = {
  domain: "keyra_test_domain",
  clientId: "keyra_test_client_id",
  redirectUri: "keyra_test_redirect_uri",
  session: "keyra_test_session",
} as const;

type SavedSession = {
  accessToken: string;
  verificationToken: string;
  expiresIn: number;
  status?: string;
  method?: string;
  user: {
    id: number;
    phone: string;
    fullName: string | null;
    email: string | null;
  } | null;
};

let cachedClient: ReturnType<typeof createKeyraAuth> | null = null;
let cachedClientKey = "";

function pretty(data: unknown) {
  return typeof data === "string" ? data : JSON.stringify(data, null, 2);
}

function getConfigFromStorage() {
  const defaultRedirect = `${window.location.origin}/callback`;
  return {
    domain: localStorage.getItem(STORAGE_KEYS.domain) ?? "https://auth.keyra.ie",
    clientId: localStorage.getItem(STORAGE_KEYS.clientId) ?? "",
    redirectUri: localStorage.getItem(STORAGE_KEYS.redirectUri) ?? defaultRedirect,
  };
}

function normalizeAndValidateRedirectUri(input: string): string {
  const redirectUri = input.trim();
  if (!redirectUri) throw new Error("redirectUri is required");
  let parsed: URL;
  try {
    parsed = new URL(redirectUri);
  } catch {
    throw new Error("redirectUri must be a valid absolute URL");
  }
  if (parsed.origin !== window.location.origin) {
    throw new Error("redirectUri must be same-origin with this example app");
  }
  return parsed.toString();
}

function getClient(configOverride?: { domain?: string; clientId?: string; redirectUri?: string }) {
  const defaults = getConfigFromStorage();
  const domain = (configOverride?.domain ?? defaults.domain).trim();
  const clientId = (configOverride?.clientId ?? defaults.clientId).trim();
  const redirectUri = normalizeAndValidateRedirectUri(configOverride?.redirectUri ?? defaults.redirectUri);
  if (!domain || !clientId || !redirectUri) throw new Error("domain, clientId, redirectUri are required");
  localStorage.setItem(STORAGE_KEYS.domain, domain);
  localStorage.setItem(STORAGE_KEYS.clientId, clientId);
  localStorage.setItem(STORAGE_KEYS.redirectUri, redirectUri);
  const nextKey = JSON.stringify({ domain, clientId, redirectUri });
  if (!cachedClient || cachedClientKey !== nextKey) {
    cachedClient = createKeyraAuth({ domain, clientId, redirectUri });
    cachedClientKey = nextKey;
  }
  return cachedClient;
}

function saveSession(session: unknown) {
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
}

function loadSession(): SavedSession | null {
  const raw = localStorage.getItem(STORAGE_KEYS.session);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedSession;
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

function clearExampleAppStorage() {
  localStorage.removeItem(STORAGE_KEYS.session);
  localStorage.removeItem(STORAGE_KEYS.clientId);
  localStorage.removeItem(STORAGE_KEYS.domain);
  localStorage.removeItem(STORAGE_KEYS.redirectUri);
  cachedClient = null;
  cachedClientKey = "";
}

async function run(label: string, fn: () => Promise<unknown>, setOutput?: (text: string) => void) {
  try {
    setOutput?.(`${label}: running...`);
    const result = await fn();
    setOutput?.(pretty({ label, ok: true, result }));
    return result;
  } catch (error) {
    setOutput?.(pretty({ label, ok: false, error: error instanceof Error ? error.message : String(error) }));
    throw error;
  }
}

function renderLoginPage() {
  const cfg = getConfigFromStorage();
  pageEl.innerHTML = `
    <div class="card">
      <h1>KEYRA Verify SDK Local Test</h1>
      <p>Run verification popup/redirect flows and inspect validated results.</p>
      <label for="domain">Auth domain</label>
      <input id="domain" value="${cfg.domain}" />
      <label for="clientId">Publishable client ID</label>
      <input id="clientId" placeholder="cp_test_xxx (publishable, not sk_*)" value="${cfg.clientId}" />
      <label for="redirectUri">Redirect URI</label>
      <input id="redirectUri" value="${cfg.redirectUri}" />
      <div class="actions">
        <button id="verifyAuto">Verify (auto)</button>
        <button id="verifyPopup">Verify (popup)</button>
        <button id="verifyRedirect">Verify (redirect)</button>
      </div>
    </div>
    <div class="card">
      <h2>Output</h2>
      <pre id="out">Ready.</pre>
    </div>
  `;

  const domainInput = document.querySelector<HTMLInputElement>("#domain");
  const clientIdInput = document.querySelector<HTMLInputElement>("#clientId");
  const redirectInput = document.querySelector<HTMLInputElement>("#redirectUri");
  const output = document.querySelector<HTMLElement>("#out");
  if (!domainInput || !clientIdInput || !redirectInput || !output) return;

  const setOutput = (text: string) => {
    output.textContent = text;
  };
  const clientFromForm = () =>
    getClient({
      domain: domainInput.value,
      clientId: clientIdInput.value,
      redirectUri: redirectInput.value,
    });

  const onSuccess = (result: unknown) => {
    saveSession(result);
    window.location.href = "/home";
  };

  document.querySelector<HTMLButtonElement>("#verifyAuto")?.addEventListener("click", () =>
    run("verify(auto)", async () => clientFromForm().verify(), setOutput).then(onSuccess).catch(() => {}),
  );
  document.querySelector<HTMLButtonElement>("#verifyPopup")?.addEventListener("click", () =>
    run("verifyWithPopup", async () => clientFromForm().verifyWithPopup(), setOutput).then(onSuccess).catch(() => {}),
  );
  document.querySelector<HTMLButtonElement>("#verifyRedirect")?.addEventListener("click", () =>
    run(
      "verifyWithRedirect",
      async () => {
        await clientFromForm().verifyWithRedirect();
        return "Redirect started";
      },
      setOutput,
    ).catch(() => {}),
  );
}

function renderCallbackPage() {
  pageEl.innerHTML = `
    <div class="card">
      <h1>Processing Verification Callback</h1>
      <p>Please wait while we complete your verification...</p>
      <pre id="out">Starting callback validation...</pre>
    </div>
  `;
  const output = document.querySelector<HTMLElement>("#out");
  const setOutput = (text: string) => {
    if (output) output.textContent = text;
  };
  void run("handleRedirectCallback", async () => getClient().handleRedirectCallback(), setOutput)
    .then((result) => {
      saveSession(result);
      window.location.href = "/home";
    })
    .catch(() => {
      window.history.replaceState({}, "", "/");
      renderLoginPage();
    });
}

function renderHomePage() {
  const session = loadSession();
  if (!session?.verificationToken && !session?.accessToken) {
    window.location.href = "/";
    return;
  }
  pageEl.innerHTML = `
    <div class="card">
      <h1>Home</h1>
      <p>Verification completed with KEYRA.</p>
      <div class="actions">
        <button id="validateToken">Validate Token (backend-style)</button>
        <button id="logout" class="secondary">Clear &amp; restart</button>
      </div>
    </div>
    <div class="card">
      <h2>User Details</h2>
      <pre id="userDetails"></pre>
    </div>
    <div class="card">
      <h2>Session Details</h2>
      <pre id="sessionDetails"></pre>
    </div>
    <div class="card">
      <h2>Validation Result</h2>
      <pre id="validationOut">Run token validation to simulate backend verification.</pre>
    </div>
  `;

  const userDetails = document.querySelector<HTMLElement>("#userDetails");
  const sessionDetails = document.querySelector<HTMLElement>("#sessionDetails");
  const validationOut = document.querySelector<HTMLElement>("#validationOut");
  if (userDetails) {
    userDetails.textContent = pretty({
      user: session.user,
    });
  }
  if (sessionDetails) {
    sessionDetails.textContent = pretty({
      verificationToken: session.verificationToken ?? session.accessToken,
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
      status: session.status ?? "approved",
      method: session.method ?? "unknown",
    });
  }

  document.querySelector<HTMLButtonElement>("#validateToken")?.addEventListener("click", async () => {
    if (!validationOut) return;
    const cfg = getConfigFromStorage();
    const token = session.verificationToken ?? session.accessToken;
    await run(
      "verify/validate",
      async () => {
        const res = await fetch(`${cfg.domain}/verify/validate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verification_token: token,
            client_id: cfg.clientId,
          }),
        });
        const json = (await res.json()) as unknown;
        if (!res.ok) throw new Error(pretty(json));
        return json;
      },
      (text) => {
        validationOut.textContent = text;
      },
    ).catch(() => {});
  });

  document.querySelector<HTMLButtonElement>("#logout")?.addEventListener("click", async () => {
    clearExampleAppStorage();
    window.location.href = "/";
  });
}

const path = window.location.pathname;
const query = new URLSearchParams(window.location.search);
const hasOAuthParams = Boolean(query.get("code") && query.get("state"));
if (path === "/callback" || hasOAuthParams) {
  renderCallbackPage();
} else if (path === "/home") {
  renderHomePage();
} else {
  renderLoginPage();
}
