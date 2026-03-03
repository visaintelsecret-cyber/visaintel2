import crypto from "node:crypto";
import { query } from "../db/index.js";

const TOKEN_BYTES = 32;
const EXPIRY_HOURS = 24;

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("hex");
}

export function getExpiry(): Date {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + EXPIRY_HOURS);
  return expiry;
}

export async function createApplicantToken(caseId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = getExpiry();

  await query(
    `INSERT INTO applicant_tokens (token_hash, case_id, expires_at)
     VALUES ($1, $2, $3)`,
    [tokenHash, caseId, expiresAt]
  );

  return { token, expiresAt };
}

export interface ApplicantTokenResult {
  caseId: string;
  valid: boolean;
  expiresAt?: string;
  expired?: boolean;
  used?: boolean;
  country?: string;
  visaType?: string;
}

/** Get country and visaType from case intake (for session restoration) */
export async function getCaseIntakeCountryVisa(caseId: string): Promise<{ country?: string; visaType?: string }> {
  const result = await query<{ raw_json: string }>(
    `SELECT raw_json FROM intake_raw_snapshots WHERE case_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [caseId]
  );
  if (result.rows.length === 0) return {};
  try {
    const raw = JSON.parse(result.rows[0].raw_json) as Record<string, unknown>;
    const travel = (raw.travel as Record<string, unknown>) ?? raw;
    const country = (travel.location as string) ?? (travel.destinationCountry as string) ?? (raw.location as string) ?? (raw.destinationCountry as string);
    const visaType = (travel.visaType as string) ?? (raw.visaType as string);
    return { country: country || undefined, visaType: visaType || undefined };
  } catch {
    return {};
  }
}

export async function validateApplicantToken(token: string): Promise<ApplicantTokenResult> {
  const tokenHash = hashToken(token);

  const result = await query<{
    case_id: string;
    expires_at: Date;
    used_at: Date | null;
  }>(
    `SELECT case_id, expires_at, used_at FROM applicant_tokens WHERE token_hash = $1`,
    [tokenHash]
  );

  if (result.rows.length === 0) {
    return { caseId: "", valid: false };
  }

  const row = result.rows[0];
  const now = new Date();
  const expiresAt = row.expires_at.toISOString();

  if (row.used_at) {
    return { caseId: row.case_id, valid: false, used: true, expiresAt };
  }

  if (row.expires_at < now) {
    return { caseId: row.case_id, valid: false, expired: true, expiresAt };
  }

  const { country, visaType } = await getCaseIntakeCountryVisa(row.case_id);
  return { caseId: row.case_id, valid: true, expiresAt, country, visaType };
}

export async function invalidateApplicantToken(token: string): Promise<boolean> {
  const tokenHash = hashToken(token);

  const result = await query(
    `UPDATE applicant_tokens SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL RETURNING id`,
    [tokenHash]
  );

  return result.rowCount !== null && result.rowCount > 0;
}
