import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { requireApplicantToken } from "../middleware/applicantAuth.js";
import { query } from "../db/index.js";
import { AppError } from "../middleware/errorHandler.js";
import { logAccess } from "../services/accessLog.js";

const router = Router();

/** Upload document (base64 in JSON). Requires applicant token. */
router.post("/upload", requireApplicantToken, async (req: Request, res: Response) => {
  const caseId = req.applicantCaseId!;
  const body = req.body as { documentType?: string; fileName?: string; content?: string; mimeType?: string };

  if (!body?.documentType?.trim() || !body?.fileName?.trim()) {
    throw new AppError(400, "documentType and fileName required", "BAD_REQUEST");
  }

  const documentType = String(body.documentType).trim().slice(0, 100);
  const fileName = String(body.fileName).trim().slice(0, 255);
  const mimeType = body.mimeType ? String(body.mimeType).slice(0, 100) : null;

  let contentBuffer: Buffer | null = null;
  if (body.content && typeof body.content === "string") {
    try {
      contentBuffer = Buffer.from(body.content, "base64");
    } catch {
      throw new AppError(400, "Invalid base64 content", "BAD_REQUEST");
    }
  }

  const contentHash = contentBuffer
    ? crypto.createHash("sha256").update(contentBuffer).digest("hex")
    : null;

  await query(
    `INSERT INTO documents (case_id, document_type, file_name, content_encrypted, content_hash, mime_type)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [caseId, documentType, fileName, contentBuffer, contentHash, mimeType]
  );

  await logAccess({
    resource: "document",
    action: "upload",
    ip: req.ip ?? req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
    outcome: "success",
    metadata: { caseId, documentType, fileName },
  });

  res.status(201).json({ success: true, caseId, documentType, fileName });
});

export default router;
