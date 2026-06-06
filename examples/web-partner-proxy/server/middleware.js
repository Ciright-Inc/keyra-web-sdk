import { keyra, keyraConfigured } from "./keyra.js";
import { findUserById } from "./db.js";

export function requireKeyra(_req, res, next) {
  if (!keyraConfigured || !keyra) {
    return res.status(503).json({
      error: "keyra_not_configured",
      message: "Set KEYRA_PROJECT_ID, KEYRA_CLIENT_ID, KEYRA_CLIENT_SECRET in .env",
    });
  }
  next();
}

/** Session must identify the user; externalUserId in body must match when present. */
export function requireSessionUser(req, res, next) {
  const sessionUserId = req.session?.pendingUserId ?? req.session?.userId;
  if (!sessionUserId) {
    return res.status(401).json({ message: "Sign in first (POST /login)" });
  }
  const bodyId = req.body?.externalUserId ? String(req.body.externalUserId) : null;
  if (bodyId && bodyId !== sessionUserId) {
    return res.status(403).json({ message: "externalUserId does not match session" });
  }
  req.externalUserId = sessionUserId;
  if (!findUserById(sessionUserId)) {
    return res.status(403).json({ message: "Unknown session user" });
  }
  next();
}
