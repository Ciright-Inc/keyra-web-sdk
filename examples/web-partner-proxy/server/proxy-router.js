/**
 * Routes expected by @keyra/web-sdk createKeyraPartner2FA({ proxyBaseUrl }).
 * Forwards to @keyra/typescript-sdk on the server (secret key never sent to browser).
 */
import { Router } from "express";
import { keyra, appReturnUrl } from "./keyra.js";
import { requireKeyra, requireSessionUser } from "./middleware.js";
import { sendKeyraProxyError } from "./keyra-proxy-errors.js";

export const proxyRouter = Router();

proxyRouter.use(requireKeyra);

proxyRouter.post("/v1/identities/status", requireSessionUser, async (req, res) => {
  try {
    const status = await keyra.get2FAStatus(req.externalUserId);
    res.json({ ...status, enabled: status.enrolled });
  } catch (err) {
    console.error("[proxy] get2FAStatus", err);
    sendKeyraProxyError(res, err);
  }
});

proxyRouter.post("/v1/identities/enroll", requireSessionUser, async (req, res) => {
  try {
    const returnUrl = req.body?.returnUrl ?? appReturnUrl;
    const session = await keyra.enable2FA(req.externalUserId, { returnUrl });
    res.json(session);
  } catch (err) {
    console.error("[proxy] enable2FA", err);
    sendKeyraProxyError(res, err);
  }
});

proxyRouter.get("/v1/identities/enroll/:enrollmentId/status", requireSessionUser, async (req, res) => {
  try {
    const result = await keyra.pollEnrollment(req.params.enrollmentId);
    res.json(result);
  } catch (err) {
    console.error("[proxy] pollEnrollment", err);
    sendKeyraProxyError(res, err);
  }
});

proxyRouter.post("/v1/auth/challenge", requireSessionUser, async (req, res) => {
  try {
    const returnUrl = req.body?.returnUrl ?? appReturnUrl;
    const challenge = await keyra.startAuthentication(req.externalUserId, {
      nonce: req.body?.nonce,
      returnUrl,
    });
    res.json(challenge);
  } catch (err) {
    console.error("[proxy] startAuthentication", err);
    sendKeyraProxyError(res, err);
  }
});

proxyRouter.get("/v1/auth/challenge/:challengeId", requireSessionUser, async (req, res) => {
  try {
    const result = await keyra.pollChallenge(req.params.challengeId);
    res.json(result);
  } catch (err) {
    console.error("[proxy] pollChallenge", err);
    sendKeyraProxyError(res, err);
  }
});

proxyRouter.post(
  "/v1/auth/challenge/:challengeId/consume",
  requireSessionUser,
  async (req, res) => {
    try {
      const token = String(req.body?.verificationToken ?? "").trim();
      if (!token) {
        return res.status(400).json({ error: "invalid_request", message: "verificationToken required" });
      }
      const result = await keyra.consumeChallenge(req.params.challengeId, token);
      req.session.loggedIn = true;
      req.session.userId = req.externalUserId;
      delete req.session.pendingUserId;
      delete req.session.pendingEnrollmentId;
      delete req.session.pendingChallengeId;
      res.json(result);
    } catch (err) {
      console.error("[proxy] consumeChallenge", err);
      sendKeyraProxyError(res, err);
    }
  },
);

proxyRouter.post("/v1/identities/:identityId/disable", requireSessionUser, async (req, res) => {
  try {
    await keyra.disable2FA(req.externalUserId, { reason: req.body?.reason });
    res.status(204).end();
  } catch (err) {
    console.error("[proxy] disable2FA", err);
    sendKeyraProxyError(res, err);
  }
});

proxyRouter.post(
  "/v1/identities/:identityId/recovery/initiate",
  requireSessionUser,
  async (req, res) => {
    try {
      const session = await keyra.recoverIdentity(req.externalUserId);
      res.json(session);
    } catch (err) {
      console.error("[proxy] recoverIdentity", err);
      sendKeyraProxyError(res, err);
    }
  },
);

proxyRouter.post(
  "/v1/identities/:identityId/recovery/codes",
  requireSessionUser,
  async (req, res) => {
    try {
      const codes = await keyra.generateRecoveryCodes(req.externalUserId);
      res.json(codes);
    } catch (err) {
      console.error("[proxy] generateRecoveryCodes", err);
      sendKeyraProxyError(res, err);
    }
  },
);
