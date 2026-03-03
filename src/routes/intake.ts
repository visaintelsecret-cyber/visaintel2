import { Router, type Request, type Response } from "express";
import { requireApplicantToken } from "../middleware/applicantAuth.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { submitIntake, saveIntakeDraft, getLatestDraft, verifyIntakeHash } from "../services/intake.js";
import { logAccess } from "../services/accessLog.js";
import { AppError } from "../middleware/errorHandler.js";

const router = Router();

router.get("/draft", requireApplicantToken, async (req: Request, res: Response) => {
  const caseId = req.applicantCaseId!;
  const draft = await getLatestDraft(caseId);
  if (!draft) {
    res.status(200).json({ draft: null, message: "No draft found" });
    return;
  }
  res.status(200).json({ draft, caseId });
});

router.post("/draft", requireApplicantToken, async (req: Request, res: Response) => {
  const caseId = req.applicantCaseId!;
  const body = req.body as Record<string, unknown>;

  if (!body || typeof body !== "object") {
    throw new AppError(400, "Intake payload required", "BAD_REQUEST");
  }

  const { token: _t, ...payload } = body;
  void _t;
  const { snapshotId } = await saveIntakeDraft(caseId, payload);

  await logAccess({
    resource: "intake",
    action: "draft",
    ip: req.ip ?? req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
    outcome: "success",
    metadata: { caseId, snapshotId },
  });

  res.status(200).json({
    success: true,
    caseId,
    snapshotId,
    message: "Draft saved. Token remains active.",
  });
});

router.post("/submit", requireApplicantToken, async (req: Request, res: Response) => {
  const caseId = req.applicantCaseId!;
  const applicantToken = (req as Request & { applicantToken?: string }).applicantToken!;
  const body = req.body as Record<string, unknown>;

  if (!body || typeof body !== "object") {
    throw new AppError(400, "Intake payload required", "BAD_REQUEST");
  }

  const { token: _t, ...payload } = body;
  void _t;
  const { snapshotId } = await submitIntake(caseId, payload, applicantToken);

  await logAccess({
    resource: "intake",
    action: "submit",
    ip: req.ip ?? req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
    outcome: "success",
    metadata: { caseId, snapshotId },
  });

  res.status(201).json({
    success: true,
    caseId,
    snapshotId,
    message: "Intake submitted. Token has been invalidated.",
  });
});

router.get("/:caseId/verify", requireAuth, requireRole(["consultant", "senior", "admin"]), async (req: Request, res: Response) => {
  const { caseId } = req.params;
  const result = await verifyIntakeHash(caseId);
  res.json(result);
});

export default router;
