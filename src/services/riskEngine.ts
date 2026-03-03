import { query } from "../db/index.js";
import { computeIntegrity } from "./integrity.js";
import { getConsistencyFindings } from "./consistency.js";
import { evaluateRedFlags, getTotalRedFlagDeduction } from "./redFlags.js";

export type RiskBand =
  | "structured_approval"
  | "controlled_risk"
  | "heightened_review"
  | "critical_refusal";

export type ConfidenceIndex = "high" | "medium" | "low";

function scoreToBand(score: number): RiskBand {
  if (score <= 30) return "structured_approval";
  if (score <= 55) return "controlled_risk";
  if (score <= 75) return "heightened_review";
  return "critical_refusal";
}

function computeConfidence(
  integrityPercent: number,
  unresolvedHigh: number,
  unresolvedMaterial: number
): ConfidenceIndex {
  if (unresolvedHigh > 0 || integrityPercent < 80) return "low";
  if (unresolvedMaterial > 0 || integrityPercent < 95) return "medium";
  return "high";
}

function subScoreFinancial(data: Record<string, unknown>): number {
  const income = Number(data.income) || 0;
  const balance = Number(data.balance) || 0;
  const months = Number(data.bank_statement_months) || 0;
  if (income <= 0 || balance <= 0) return 30;
  const ratio = balance / (income * (months / 6 || 1));
  if (ratio >= 3) return 100;
  if (ratio >= 1) return 70 + (ratio - 1) * 15;
  return Math.max(0, Math.min(100, ratio * 70));
}

function subScoreTravel(data: Record<string, unknown>): number {
  const history = data.travel_history as Array<unknown>;
  const visaHistory = data.visa_history as Array<unknown>;
  const refusals = Number(data.refusal_count) || 0;
  const overstays = Number(data.overstay_count) || 0;
  let score = 70;
  if (Array.isArray(history) && history.length > 0) score += 15;
  if (Array.isArray(visaHistory) && visaHistory.length > 0) score += 15;
  score -= refusals * 20;
  score -= overstays * 30;
  return Math.max(0, Math.min(100, score));
}

function subScoreHomeTies(data: Record<string, unknown>): number {
  const tenureYears = Number(data.employment_tenure_years) || 0;
  const hasProperty = data.property_ownership === true || data.property_ownership === "yes";
  const familyCount = Number(data.dependent_count) || 0;
  let score = 50;
  if (tenureYears >= 5) score += 25;
  else if (tenureYears >= 2) score += 15;
  if (hasProperty) score += 15;
  if (familyCount > 0) score += 10;
  return Math.max(0, Math.min(100, score));
}

function subScoreDocumentation(data: Record<string, unknown>): number {
  const passport = data.passport_uploaded === true || (typeof data.passport_uploaded === "string" && data.passport_uploaded.length > 0);
  const bank = data.bank_statement_uploaded === true || (typeof data.bank_statement_uploaded === "string" && data.bank_statement_uploaded.length > 0);
  let score = 0;
  if (passport) score += 50;
  if (bank) score += 50;
  return score;
}

export interface ScoreResult {
  riskScore: number;
  riskBand: RiskBand;
  subScores: Record<string, number>;
  confidenceIndex: ConfidenceIndex;
  embassyMultiplier: number;
  embassyAdjustedScore: number;
  redFlagDeductions: number;
  modelVersionId: string;
}

export async function computeRiskScore(
  caseId: string,
  embassyCode: string = "default"
): Promise<ScoreResult> {
  const caseResult = await query<{ status: string; locked_at: string | null }>(`SELECT status, locked_at FROM cases WHERE id = $1`, [caseId]);
  if (caseResult.rows.length === 0) throw new Error("Case not found");
  if (caseResult.rows[0].locked_at) throw new Error("Case is locked");
  if (caseResult.rows[0].status !== "scoring_complete") {
    throw new Error("Case must be in scoring_complete status to run risk score");
  }

  const integrity = await computeIntegrity(caseId);
  if (!integrity.canScore) {
    throw new Error(`Cannot score: data completeness ${integrity.completenessPercent}% < 95%`);
  }

  const consistency = await getConsistencyFindings(caseId);
  const unresolvedHigh = consistency.findings.filter(
    (f) => f.severity === "high" && !f.resolvedAt
  ).length;
  const unresolvedMaterial = consistency.findings.filter(
    (f) => f.severity === "material" && !f.resolvedAt
  ).length;

  const intakeResult = await query<{ identity: string; travel: string; financial: string; home_ties: string; documents: string }>(
    `SELECT identity, travel, financial, home_ties, documents
     FROM intake_processed WHERE case_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [caseId]
  );

  if (intakeResult.rows.length === 0) {
    throw new Error("No intake data found");
  }

  const row = intakeResult.rows[0];
  const financial = (typeof row.financial === "object" && row.financial ? row.financial : {}) as Record<string, unknown>;
  const travel = (typeof row.travel === "object" && row.travel ? row.travel : {}) as Record<string, unknown>;
  const homeTies = (typeof row.home_ties === "object" && row.home_ties ? row.home_ties : {}) as Record<string, unknown>;
  const documents = (typeof row.documents === "object" && row.documents ? row.documents : {}) as Record<string, unknown>;

  const intakeData = { financial, travel, home_ties: homeTies, identity: {}, documents };
  await evaluateRedFlags(caseId, intakeData, embassyCode);
  const redFlagDeductions = await getTotalRedFlagDeduction(caseId);

  const subScores = {
    financial: subScoreFinancial(financial),
    travel: subScoreTravel(travel),
    home_ties: subScoreHomeTies(homeTies),
    documentation: subScoreDocumentation(documents),
  };

  const modelResult = await query<{ id: string; weight_structure: string | object; multiplier_set: string | object }>(
    `SELECT id, weight_structure, multiplier_set FROM model_versions ORDER BY release_date DESC LIMIT 1`
  );

  if (modelResult.rows.length === 0) {
    throw new Error("No model version configured");
  }

  const model = modelResult.rows[0];
  const weights = (typeof model.weight_structure === "string"
    ? JSON.parse(model.weight_structure)
    : model.weight_structure) as Record<string, number>;
  const multipliers = (typeof model.multiplier_set === "string"
    ? JSON.parse(model.multiplier_set)
    : model.multiplier_set) as Record<string, number>;
  const embassyMultiplier = multipliers[embassyCode] ?? multipliers["default"] ?? 1;

  const baseScore =
    (subScores.financial * (weights.financial ?? 0.3)) +
    (subScores.travel * (weights.travel ?? 0.2)) +
    (subScores.home_ties * (weights.home_ties ?? 0.2)) +
    (subScores.documentation * (weights.documentation ?? 0.15));

  const riskScore = Math.max(0, Math.min(100, baseScore - redFlagDeductions));
  const embassyAdjustedScore = Math.max(0, Math.min(100, riskScore * embassyMultiplier));

  const confidenceIndex = computeConfidence(
    integrity.completenessPercent,
    unresolvedHigh,
    unresolvedMaterial
  );

  const riskBand = scoreToBand(embassyAdjustedScore);

  const existing = await query(`SELECT id FROM case_scores WHERE case_id = $1`, [caseId]);
  if (existing.rows.length > 0) {
    await query(
      `UPDATE case_scores SET model_version_id = $1, risk_score = $2, risk_band = $3, sub_scores = $4, confidence_index = $5, embassy_multiplier = $6, embassy_adjusted_score = $7, red_flag_deductions = $8 WHERE case_id = $9`,
      [model.id, riskScore, riskBand, JSON.stringify(subScores), confidenceIndex, embassyMultiplier, embassyAdjustedScore, redFlagDeductions, caseId]
    );
  } else {
    await query(
      `INSERT INTO case_scores (case_id, model_version_id, risk_score, risk_band, sub_scores, confidence_index, embassy_multiplier, embassy_adjusted_score, red_flag_deductions)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [caseId, model.id, riskScore, riskBand, JSON.stringify(subScores), confidenceIndex, embassyMultiplier, embassyAdjustedScore, redFlagDeductions]
    );
  }

  await query(
    `UPDATE cases SET status = 'advisory_generated', updated_at = now() WHERE id = $1`,
    [caseId]
  );

  return {
    riskScore,
    riskBand,
    subScores,
    confidenceIndex,
    embassyMultiplier,
    embassyAdjustedScore,
    redFlagDeductions,
    modelVersionId: model.id,
  };
}
