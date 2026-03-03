import crypto from "node:crypto";
import { query } from "../db/index.js";
import { logger } from "../lib/logger.js";
import { invalidateApplicantToken } from "./applicantToken.js";
import { transitionCase } from "./caseLifecycle.js";
import { computeRiskScore } from "./riskEngine.js";

function computeHash(data: string | object): string {
  const str = typeof data === "string" ? data : JSON.stringify(data);
  return crypto.createHash("sha256").update(str).digest("hex");
}

/**
 * Map DS-160 form structure to risk-engine expected schema.
 * Risk engine expects: travel_history, visa_history, income, balance, bank_statement_months,
 * employment_tenure_years, property_ownership, dependent_count, passport_uploaded, bank_statement_uploaded.
 */
function mapDs160ToRiskSchema(raw: Record<string, unknown>): {
  identity: Record<string, unknown>;
  travel: Record<string, unknown>;
  financial: Record<string, unknown>;
  home_ties: Record<string, unknown>;
  documents: Record<string, unknown>;
} {
  const identity = (raw.identity as Record<string, unknown>) ?? {};
  const travel = (raw.travel as Record<string, unknown>) ?? {};
  const financial = (raw.financial as Record<string, unknown>) ?? {};
  const homeTies = (raw.home_ties as Record<string, unknown>) ?? {};
  const documents = (raw.documents as Record<string, unknown>) ?? {};
  const rawIdentity = (identity.raw as Record<string, unknown>) ?? {};

  const fullName = [rawIdentity.surnames, rawIdentity.givenNames].filter(Boolean).join(" ").trim() || undefined;
  const mappedIdentity = {
    ...identity,
    full_name: fullName ?? identity.full_name,
    citizenship: rawIdentity.nationality ?? identity.citizenship,
    date_of_birth: rawIdentity.dateOfBirth ?? identity.date_of_birth,
    employment_status: financial.primaryOccupation ?? identity.employment_status,
  };

  const countriesVisited = (identity.countriesVisited as string[] | undefined) ?? [];
  const travelHistory = Array.isArray(countriesVisited)
    ? countriesVisited.map((c) => ({ country: c }))
    : (travel.travel_history as unknown[]) ?? (travel.travelHistory as unknown[]) ?? [];
  const issuedVisa = rawIdentity.issuedVisa ?? travel.issuedVisa;
  const visaHistory = issuedVisa === "yes" ? [{ country: travel.location ?? "unknown" }] : [];
  const refusalCount = rawIdentity.refusedVisa === "yes" ? 1 : Number(travel.refusal_count) ?? 0;
  const mappedTravel = {
    ...travel,
    travel_history: travel.travel_history ?? travelHistory,
    visa_history: travel.visa_history ?? visaHistory,
    refusal_count: travel.refusal_count ?? refusalCount,
    overstay_count: travel.overstay_count ?? 0,
  };

  const mappedFinancial = {
    ...financial,
    income: financial.income ?? 0,
    balance: financial.balance ?? 0,
    bank_statement_months: financial.bank_statement_months ?? 0,
    employment_tenure_years: financial.employment_tenure_years ?? 0,
  };

  const mappedHomeTies = {
    ...homeTies,
    employment_tenure: homeTies.employment_tenure ?? homeTies.employment_tenure_years ?? 0,
    employment_tenure_years: homeTies.employment_tenure_years ?? 0,
    property_ownership: homeTies.property_ownership ?? false,
    dependent_count: homeTies.dependent_count ?? 0,
    family_structure: homeTies.family_structure ?? "unknown",
  };

  const docsObj = documents as Record<string, unknown>;
  const hasSectionWithFiles = (arr: unknown): boolean =>
    Array.isArray(arr) && (arr as { fileCount?: number }[]).some((i) => (i?.fileCount ?? 0) > 0);
  const passportSection = docsObj.passport as unknown[] | undefined;
  const personalSection = docsObj.personal as unknown[] | undefined;
  const financialSection = docsObj.financial as unknown[] | undefined;
  const passportUploaded =
    docsObj.passport_uploaded === true ||
    (typeof docsObj.passport_uploaded === "string" && docsObj.passport_uploaded.length > 0) ||
    hasSectionWithFiles(passportSection) ||
    hasSectionWithFiles(personalSection);
  const bankUploaded =
    docsObj.bank_statement_uploaded === true ||
    (typeof docsObj.bank_statement_uploaded === "string" && docsObj.bank_statement_uploaded.length > 0) ||
    hasSectionWithFiles(financialSection);
  const mappedDocuments = {
    ...docsObj,
    passport_uploaded: passportUploaded ? true : undefined,
    bank_statement_uploaded: bankUploaded ? true : undefined,
  };

  return {
    identity: mappedIdentity,
    travel: mappedTravel,
    financial: mappedFinancial,
    home_ties: mappedHomeTies,
    documents: mappedDocuments,
  };
}

export function normalizeIntake(raw: Record<string, unknown>): {
  identity: Record<string, unknown>;
  travel: Record<string, unknown>;
  financial: Record<string, unknown>;
  home_ties: Record<string, unknown>;
  documents: Record<string, unknown>;
} {
  return mapDs160ToRiskSchema(raw);
}

export async function submitIntake(
  caseId: string,
  rawPayload: Record<string, unknown>,
  applicantToken: string
): Promise<{ snapshotId: string }> {
  const statusResult = await query<{ status: string; locked_at: string | null }>(
    `SELECT status, locked_at FROM cases WHERE id = $1`,
    [caseId]
  );
  if (statusResult.rows.length === 0) throw new Error("Case not found");
  if (statusResult.rows[0].locked_at) throw new Error("Case is locked");
  if (statusResult.rows[0].status !== "intake_pending") {
    throw new Error("Case not in intake_pending status");
  }

  const rawStr = JSON.stringify(rawPayload);
  const hash = computeHash(rawStr);

  const snapshotResult = await query<{ id: string }>(
    `INSERT INTO intake_raw_snapshots (case_id, raw_json, hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [caseId, rawStr, hash]
  );

  const snapshotId = snapshotResult.rows[0].id;
  const normalized = normalizeIntake(rawPayload);

  await query(
    `INSERT INTO intake_processed (case_id, raw_snapshot_id, identity, travel, financial, home_ties, documents)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      caseId,
      snapshotId,
      JSON.stringify(normalized.identity),
      JSON.stringify(normalized.travel),
      JSON.stringify(normalized.financial),
      JSON.stringify(normalized.home_ties),
      JSON.stringify(normalized.documents),
    ]
  );

  await invalidateApplicantToken(applicantToken);
  await transitionCase(caseId, "scoring_complete");

  try {
    await computeRiskScore(caseId, "default");
  } catch (err) {
    logger.warn("Auto risk scoring failed after submit", { caseId, err: err instanceof Error ? err.message : err });
  }

  return { snapshotId };
}

/** Save draft without invalidating token — retains country, visa type, form data for session restore */
export async function saveIntakeDraft(
  caseId: string,
  rawPayload: Record<string, unknown>
): Promise<{ snapshotId: string }> {
  const statusResult = await query<{ status: string; locked_at: string | null }>(
    `SELECT status, locked_at FROM cases WHERE id = $1`,
    [caseId]
  );
  if (statusResult.rows.length === 0) throw new Error("Case not found");
  if (statusResult.rows[0].locked_at) throw new Error("Case is locked");
  if (statusResult.rows[0].status !== "intake_pending") {
    throw new Error("Case not in intake_pending status");
  }

  const rawStr = JSON.stringify(rawPayload);
  const hash = computeHash(rawStr);

  const snapshotResult = await query<{ id: string }>(
    `INSERT INTO intake_raw_snapshots (case_id, raw_json, hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [caseId, rawStr, hash]
  );

  const snapshotId = snapshotResult.rows[0].id;
  const normalized = normalizeIntake(rawPayload);

  await query(
    `INSERT INTO intake_processed (case_id, raw_snapshot_id, identity, travel, financial, home_ties, documents)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      caseId,
      snapshotId,
      JSON.stringify(normalized.identity),
      JSON.stringify(normalized.travel),
      JSON.stringify(normalized.financial),
      JSON.stringify(normalized.home_ties),
      JSON.stringify(normalized.documents),
    ]
  );

  return { snapshotId };
}

/** Get latest draft (raw payload) for a case. Used to restore form state. */
export async function getLatestDraft(caseId: string): Promise<Record<string, unknown> | null> {
  const result = await query<{ raw_json: string }>(
    `SELECT raw_json FROM intake_raw_snapshots WHERE case_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [caseId]
  );
  if (result.rows.length === 0) return null;
  try {
    return JSON.parse(result.rows[0].raw_json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function verifyIntakeHash(caseId: string): Promise<{
  valid: boolean;
  snapshotId?: string;
  message?: string;
}> {
  const result = await query<{ id: string; raw_json: string; hash: string }>(
    `SELECT id, raw_json, hash FROM intake_raw_snapshots WHERE case_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [caseId]
  );

  if (result.rows.length === 0) {
    return { valid: false, message: "No intake snapshot found" };
  }

  const row = result.rows[0];
  const computed = computeHash(row.raw_json);

  return {
    valid: computed === row.hash,
    snapshotId: row.id,
    message: computed === row.hash ? undefined : "Hash mismatch - possible tampering",
  };
}
