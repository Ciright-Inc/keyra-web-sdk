import dotenv from "dotenv";
import express from "express";
import session from "express-session";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findUserByEmail, findUserById, verifyPassword } from "./db.js";
import { keyraConfigured } from "./keyra.js";
import { proxyRouter } from "./proxy-router.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env"), override: true });

const PORT = Number(process.env.PORT ?? 3002);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5174";

const app = express();

app.use(
  express.json(),
  session({
    secret: process.env.SESSION_SECRET ?? "keyra-web-partner-proxy-demo",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" },
  }),
);

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

/** Email/password only — KEYRA calls go through /api/keyra via @keyra/web-sdk */
app.post("/login", async (req, res) => {
  try {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }
    const user = await findUserByEmail(email);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    req.session.pendingUserId = user.id;
    return res.json({ userId: user.id, email: user.email });
  } catch (err) {
    console.error("[POST /login]", err);
    return res.status(500).json({ message: err instanceof Error ? err.message : "Login failed" });
  }
});

app.get("/me", (req, res) => {
  if (!req.session.loggedIn || !req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  const user = findUserById(req.session.userId);
  return res.json({ userId: req.session.userId, email: user?.email ?? null });
});

app.post("/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

/** After enrollment COMPLETED (browser polled via web-sdk), establish app session */
app.post("/auth/enrollment/complete", async (req, res) => {
  const userId = String(req.body?.userId ?? "").trim();
  if (!userId || req.session.pendingUserId !== userId) {
    return res.status(403).json({ message: "Invalid enrollment session" });
  }
  req.session.loggedIn = true;
  req.session.userId = userId;
  delete req.session.pendingUserId;
  return res.json({ success: true });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, keyraConfigured, proxyBaseUrl: "/api/keyra" });
});

/** Browser: createKeyraPartner2FA({ proxyBaseUrl: "http://localhost:3002/api/keyra" }) */
app.use("/api/keyra", proxyRouter);

app.listen(PORT, () => {
  console.log(`Web partner-proxy API http://localhost:${PORT}`);
  console.log(`  Proxy mount: http://localhost:${PORT}/api/keyra`);
  console.log(`  CORS origin: ${CLIENT_ORIGIN}`);
  if (!keyraConfigured) {
    console.warn("KEYRA_* env vars missing — copy .env.example to .env");
  }
});
