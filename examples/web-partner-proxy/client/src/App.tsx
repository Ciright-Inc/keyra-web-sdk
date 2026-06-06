import { useCallback, useState } from "react";
import QRCode from "qrcode";
import { apiJson, keyra } from "./keyra";

type Step = "login" | "enroll" | "challenge" | "done";

export function App() {
  const [email, setEmail] = useState("demo@example.com");
  const [password, setPassword] = useState("password");
  const [userId, setUserId] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("login");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const makeQr = useCallback(async (url: string) => {
    setQrDataUrl(await QRCode.toDataURL(url, { margin: 1, width: 220 }));
  }, []);

  const runKeyraFlow = useCallback(
    async (uid: string) => {
      const returnUrl =
        import.meta.env.VITE_APP_RETURN_URL ??
        `${window.location.origin}/done`;

      const identity = await keyra.get2FAStatus(uid);
      if (!identity.enabled) {
        setStep("enroll");
        setStatusText("Scan to enroll KEYRA on your phone…");
        const session = await keyra.enable2FA(uid, { returnUrl });
        await makeQr(session.qrCode);
        const result = await keyra.waitForEnrollment(session.enrollmentId);
        if (result.terminal !== "COMPLETED") {
          throw new Error(`Enrollment ended: ${result.terminal ?? result.status}`);
        }
        await apiJson("/auth/enrollment/complete", {
          method: "POST",
          body: JSON.stringify({ userId: uid }),
        });
        setStep("done");
        setStatusText("Enrollment complete — you are signed in.");
        setQrDataUrl(null);
        return;
      }

      setStep("challenge");
      setStatusText("Scan to approve sign-in on your phone…");
      const challenge = await keyra.startAuthentication(uid, { returnUrl });
      await makeQr(challenge.qrCode);
      const approved = await keyra.waitForChallengeApproval(challenge.challengeId);
      await keyra.consumeChallenge(challenge.challengeId, approved.verificationToken!);
      setStep("done");
      setStatusText("Challenge approved — you are signed in.");
      setQrDataUrl(null);
    },
    [makeQr],
  );

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const login = await apiJson<{ userId: string; email: string }>("/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setUserId(login.userId);
      await runKeyraFlow(login.userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStep("login");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <header>
        <p className="eyebrow">@keyra/web-sdk</p>
        <h1>Partner 2FA via your API proxy</h1>
        <p className="lede">
          The browser calls <code>/api/keyra/v1/*</code> on your server. Your server forwards to
          KEYRA with <code>@keyra/typescript-sdk</code> — the secret key never leaves the backend.
        </p>
      </header>

      {step === "login" && (
        <form className="card" onSubmit={onLogin}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <button type="submit" disabled={busy}>
            {busy ? "Working…" : "Sign in with KEYRA"}
          </button>
          <p className="hint">Demo user: demo@example.com / password</p>
        </form>
      )}

      {(step === "enroll" || step === "challenge") && (
        <section className="card center">
          <p>{statusText}</p>
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="KEYRA QR code" width={220} height={220} />
          ) : null}
          {userId ? <p className="hint">User: {userId}</p> : null}
        </section>
      )}

      {step === "done" && (
        <section className="card center">
          <p>{statusText}</p>
          <button
            type="button"
            onClick={async () => {
              const me = await apiJson<{ userId: string; email: string }>("/me");
              setStatusText(`Session OK — ${me.email} (${me.userId})`);
            }}
          >
            Verify session (/me)
          </button>
        </section>
      )}

      {error ? <p className="error">{error}</p> : null}
    </main>
  );
}
