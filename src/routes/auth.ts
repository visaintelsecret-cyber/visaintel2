import { Router, type Request, type Response } from "express";
import { body } from "express-validator";
import bcrypt from "bcrypt";
import { query } from "../db/index.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../services/jwt.js";
import {
  validateApplicantToken,
  invalidateApplicantToken,
} from "../services/applicantToken.js";
import { logAccess } from "../services/accessLog.js";
import { validate } from "../middleware/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { STAFF_ROLES } from "../types/auth.js";

const router = Router();

function getClientInfo(req: Request): { ip?: string; userAgent?: string } {
  return {
    ip: req.ip ?? req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
  };
}

router.post(
  "/login",
  validate([
    body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
    body("password").notEmpty().withMessage("Password required"),
  ]),
  async (req: Request, res: Response) => {
    const { email, password } = req.body as { email: string; password: string };
    const { ip, userAgent } = getClientInfo(req);

    const result = await query<{
    id: string;
    email: string;
    role: string;
    password_hash: string | null;
  }>(`SELECT id, email, role, password_hash FROM users WHERE email = $1`, [email]);

  if (result.rows.length === 0) {
    await logAccess({
      resource: "auth",
      action: "login",
      ip,
      userAgent,
      outcome: "failure",
      metadata: { reason: "user_not_found" },
    });
    throw new AppError(401, "Invalid credentials", "UNAUTHORIZED");
  }

  const user = result.rows[0];

  if (!user.password_hash) {
    await logAccess({
      resource: "auth",
      action: "login",
      actorId: user.id,
      role: user.role,
      ip,
      userAgent,
      outcome: "failure",
      metadata: { reason: "no_password" },
    });
    throw new AppError(401, "Invalid credentials", "UNAUTHORIZED");
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    await logAccess({
      resource: "auth",
      action: "login",
      actorId: user.id,
      role: user.role,
      ip,
      userAgent,
      outcome: "failure",
      metadata: { reason: "invalid_password" },
    });
    throw new AppError(401, "Invalid credentials", "UNAUTHORIZED");
  }

  if (!STAFF_ROLES.includes(user.role as "consultant" | "senior" | "admin")) {
    await logAccess({
      resource: "auth",
      action: "login",
      actorId: user.id,
      role: user.role,
      ip,
      userAgent,
      outcome: "failure",
      metadata: { reason: "staff_only" },
    });
    throw new AppError(403, "Staff login only", "FORBIDDEN");
  }

  const accessToken = signAccessToken(user.id, user.email, user.role as "consultant" | "senior" | "admin");
  const refreshToken = signRefreshToken(user.id, user.email, user.role as "consultant" | "senior" | "admin");

  const crypto = await import("node:crypto");
  const refreshHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
  const refreshExpiry = new Date();
  refreshExpiry.setDate(refreshExpiry.getDate() + 7);

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [user.id, refreshHash, refreshExpiry]
  );

  await logAccess({
    actorId: user.id,
    role: user.role,
    resource: "auth",
    action: "login",
    ip,
    userAgent,
    outcome: "success",
  });

    res.json({
      accessToken,
      refreshToken,
      expiresIn: 900,
      user: { id: user.id, email: user.email, role: user.role },
    });
  }
);

router.post(
  "/refresh",
  validate([body("refreshToken").notEmpty().withMessage("Refresh token required")]),
  async (req: Request, res: Response) => {
  const { refreshToken } = req.body as { refreshToken: string };
  const { ip, userAgent } = getClientInfo(req);

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    await logAccess({
      resource: "auth",
      action: "refresh",
      ip,
      userAgent,
      outcome: "failure",
      metadata: { reason: "invalid_token" },
    });
    throw new AppError(401, "Invalid or expired refresh token", "UNAUTHORIZED");
  }

  const crypto = await import("node:crypto");
  const refreshHash = crypto.createHash("sha256").update(refreshToken).digest("hex");

  const result = await query<{ user_id: string }>(
    `SELECT user_id FROM refresh_tokens 
     WHERE token_hash = $1 AND expires_at > now() AND revoked_at IS NULL`,
    [refreshHash]
  );

  if (result.rows.length === 0) {
    await logAccess({
      actorId: payload.sub,
      role: payload.role,
      resource: "auth",
      action: "refresh",
      ip,
      userAgent,
      outcome: "failure",
      metadata: { reason: "token_revoked_or_expired" },
    });
    throw new AppError(401, "Refresh token revoked or expired", "UNAUTHORIZED");
  }

  const accessToken = signAccessToken(payload.sub, payload.email, payload.role);

  await logAccess({
    actorId: payload.sub,
    role: payload.role,
    resource: "auth",
    action: "refresh",
    ip,
    userAgent,
    outcome: "success",
  });

  res.json({ accessToken, expiresIn: 900 });
});

router.post(
  "/applicant/validate",
  validate([body("token").notEmpty().withMessage("Token required")]),
  async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  const { ip, userAgent } = getClientInfo(req);

  const result = await validateApplicantToken(token);

  await logAccess({
    resource: "applicant_token",
    action: "validate",
    ip,
    userAgent,
    outcome: result.valid ? "success" : "failure",
    metadata: {
      caseId: result.caseId || undefined,
      expired: result.expired,
      used: result.used,
    },
  });

  if (!result.valid) {
    const reason = result.used
      ? "Token already used"
      : result.expired
        ? "Token expired"
        : "Invalid token";
    throw new AppError(401, reason, "UNAUTHORIZED");
  }

  res.json({
    valid: true,
    caseId: result.caseId,
    expiresAt: result.expiresAt,
    country: result.country ?? undefined,
    visaType: result.visaType ?? undefined,
  });
});

router.post(
  "/applicant/invalidate",
  validate([body("token").notEmpty().withMessage("Token required")]),
  async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  const { ip, userAgent } = getClientInfo(req);

  const invalidated = await invalidateApplicantToken(token);

  await logAccess({
    resource: "applicant_token",
    action: "invalidate",
    ip,
    userAgent,
    outcome: invalidated ? "success" : "failure",
  });

  res.json({ invalidated });
});

export default router;
