import { query } from "../db/index.js";
import { fetchOpenAIAdvisory } from "./openaiAdvisory.js";

export interface AIAdvisoryOutput {
  strengths: string[];
  weaknesses: string[];
  embassy_sensitivity_notes: string[];
  strategic_recommendations: string[];
}

const ADVISORY_SCHEMA = {
  strengths: (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string"),
  weaknesses: (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string"),
  embassy_sensitivity_notes: (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string"),
  strategic_recommendations: (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string"),
};

function validateAdvisory(obj: unknown): AIAdvisoryOutput {
  if (!obj || typeof obj !== "object") {
    throw new Error("Invalid advisory: must be object");
  }
  const o = obj as Record<string, unknown>;
  if (!ADVISORY_SCHEMA.strengths(o.strengths)) throw new Error("Invalid advisory: strengths must be string[]");
  if (!ADVISORY_SCHEMA.weaknesses(o.weaknesses)) throw new Error("Invalid advisory: weaknesses must be string[]");
  if (!ADVISORY_SCHEMA.embassy_sensitivity_notes(o.embassy_sensitivity_notes)) throw new Error("Invalid advisory: embassy_sensitivity_notes must be string[]");
  if (!ADVISORY_SCHEMA.strategic_recommendations(o.strategic_recommendations)) throw new Error("Invalid advisory: strategic_recommendations must be string[]");
  return {
    strengths: o.strengths,
    weaknesses: o.weaknesses,
    embassy_sensitivity_notes: o.embassy_sensitivity_notes,
    strategic_recommendations: o.strategic_recommendations,
  };
}

function generateMockAdvisory(data: {
  subScores: Record<string, number>;
  riskBand: string;
  redFlags: string[];
  consistencyCount: number;
}): AIAdvisoryOutput {
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const notes: string[] = [];
  const recommendations: string[] = [];

  if (data.subScores.financial >= 70) strengths.push("Strong financial profile with consistent income and balance.");
  else if (data.subScores.financial < 50) weaknesses.push("Financial documentation may need strengthening.");

  if (data.subScores.travel >= 70) strengths.push("Positive travel compliance history.");
  else if (data.subScores.travel < 50) weaknesses.push("Travel history or visa compliance may require additional explanation.");

  if (data.subScores.home_ties >= 70) strengths.push("Demonstrated home-country ties.");
  else weaknesses.push("Consider documenting additional ties to home country.");

  if (data.subScores.documentation >= 80) strengths.push("Documentation appears complete.");
  else weaknesses.push("Ensure all required documents are uploaded and legible.");

  if (data.redFlags.length > 0) {
    weaknesses.push(`Red flags detected: ${data.redFlags.join(", ")}. Address in supporting documentation.`);
    recommendations.push("Provide explanatory statements for any flagged areas.");
  }

  if (data.consistencyCount > 0) {
    notes.push("Resolve any data inconsistencies before submission.");
  }

  if (data.riskBand === "critical_refusal" || data.riskBand === "heightened_review") {
    recommendations.push("Consider strengthening application before embassy submission.");
  }

  notes.push("Advisory is probabilistic. Final decision rests with embassy.");

  return {
    strengths: strengths.length > 0 ? strengths : ["Case under review."],
    weaknesses: weaknesses.length > 0 ? weaknesses : ["No major weaknesses identified."],
    embassy_sensitivity_notes: notes.length > 0 ? notes : ["Standard embassy evaluation applies."],
    strategic_recommendations: recommendations.length > 0 ? recommendations : ["Proceed with standard submission."],
  };
}

export async function generateAdvisory(caseId: string): Promise<AIAdvisoryOutput> {
  const scoreResult = await query<{ sub_scores: string; risk_band: string; risk_score: string }>(
    `SELECT sub_scores, risk_band, risk_score FROM case_scores WHERE case_id = $1`,
    [caseId]
  );
  if (scoreResult.rows.length === 0) {
    throw new Error("Case must be scored before generating advisory");
  }

  const redFlags = await query<{ flag_id: string }>(`SELECT flag_id FROM case_red_flags WHERE case_id = $1`, [caseId]);
  const consistency = await query(`SELECT COUNT(*) as c FROM consistency_findings WHERE case_id = $1 AND resolved_at IS NULL`, [caseId]);

  const rawSubScores = scoreResult.rows[0].sub_scores;
  const subScores = (typeof rawSubScores === "string" ? JSON.parse(rawSubScores) : rawSubScores) as Record<string, number>;
  const riskBand = scoreResult.rows[0].risk_band;
  const riskScore = Number(scoreResult.rows[0].risk_score) ?? 0;
  const ctx = {
    subScores,
    riskBand,
    riskScore,
    redFlags: redFlags.rows.map((r) => r.flag_id),
    consistencyCount: Number(consistency.rows[0]?.c ?? 0),
  };

  // AI contextual analysis (assists); engine controls scoring. Fallback to rule-based mock if no API key or API fails.
  let advisory: AIAdvisoryOutput;
  const aiResult = await fetchOpenAIAdvisory(ctx);
  const modelVersion = aiResult ? "ai-contextual" : "v1.0";
  if (aiResult) {
    advisory = aiResult;
  } else {
    advisory = generateMockAdvisory(ctx);
  }

  const validated = validateAdvisory(advisory);

  const existing = await query(`SELECT id FROM case_ai_advisory WHERE case_id = $1`, [caseId]);
  if (existing.rows.length > 0) {
    await query(
      `UPDATE case_ai_advisory SET strengths = $1, weaknesses = $2, embassy_sensitivity_notes = $3, strategic_recommendations = $4, model_version = $5
       WHERE case_id = $6`,
      [
        JSON.stringify(validated.strengths),
        JSON.stringify(validated.weaknesses),
        JSON.stringify(validated.embassy_sensitivity_notes),
        JSON.stringify(validated.strategic_recommendations),
        modelVersion,
        caseId,
      ]
    );
  } else {
    await query(
      `INSERT INTO case_ai_advisory (case_id, strengths, weaknesses, embassy_sensitivity_notes, strategic_recommendations, model_version)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        caseId,
        JSON.stringify(validated.strengths),
        JSON.stringify(validated.weaknesses),
        JSON.stringify(validated.embassy_sensitivity_notes),
        JSON.stringify(validated.strategic_recommendations),
        modelVersion,
      ]
    );
  }

  return validated;
}

export async function getAdvisory(caseId: string): Promise<AIAdvisoryOutput | null> {
  const result = await query<{ strengths: string | object; weaknesses: string | object; embassy_sensitivity_notes: string | object; strategic_recommendations: string | object }>(
    `SELECT strengths, weaknesses, embassy_sensitivity_notes, strategic_recommendations
     FROM case_ai_advisory WHERE case_id = $1`,
    [caseId]
  );
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const parseJsonb = (v: string | object): string[] =>
    (typeof v === "string" ? JSON.parse(v) : v) as string[];
  return {
    strengths: parseJsonb(row.strengths),
    weaknesses: parseJsonb(row.weaknesses),
    embassy_sensitivity_notes: parseJsonb(row.embassy_sensitivity_notes),
    strategic_recommendations: parseJsonb(row.strategic_recommendations),
  };
}
