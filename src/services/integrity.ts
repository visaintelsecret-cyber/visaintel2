import { query } from "../db/index.js";

const REQUIRED_FIELDS: Record<string, string[]> = {
  identity: ["full_name", "citizenship", "date_of_birth", "employment_status"],
  travel: ["travel_history", "visa_history"],
  financial: ["income", "bank_statement_months", "balance"],
  home_ties: ["employment_tenure", "property_ownership", "family_structure"],
  documents: ["passport_uploaded", "bank_statement_uploaded"],
};

function countRequired(): number {
  return Object.values(REQUIRED_FIELDS).reduce((sum, arr) => sum + arr.length, 0);
}

function countPopulated(data: Record<string, unknown>, domain: string): number {
  const fields = REQUIRED_FIELDS[domain] ?? [];
  let count = 0;
  const obj = (data[domain] ?? data) as Record<string, unknown>;
  for (const field of fields) {
    const val = obj[field];
    if (val !== undefined && val !== null && val !== "") {
      count++;
    }
  }
  return count;
}

function getDocumentCompleteness(docs: Record<string, unknown>): number {
  const required = ["passport_uploaded", "bank_statement_uploaded"];
  let present = 0;
  for (const key of required) {
    const val = docs[key];
    if (val === true || (typeof val === "string" && val.length > 0)) {
      present++;
    }
  }
  return required.length > 0 ? (present / required.length) * 100 : 100;
}

function checkTimelineConsistency(data: Record<string, unknown>): boolean {
  const travel = data.travel as Record<string, unknown> | undefined;
  if (!travel?.travel_history) return true;
  const history = travel.travel_history as Array<{ departure?: string; return?: string }>;
  if (!Array.isArray(history)) return true;
  for (const entry of history) {
    if (entry.departure && entry.return) {
      if (new Date(entry.return) < new Date(entry.departure)) {
        return false;
      }
    }
  }
  return true;
}

export interface IntegrityResult {
  totalScore: number;
  completenessPercent: number;
  documentCompleteness: number;
  timelineConsistent: boolean;
  breakdown: Record<string, { count: number; total: number; percent: number }>;
  canScore: boolean;
}

export async function computeIntegrity(caseId: string): Promise<IntegrityResult> {
  const result = await query<{ identity: string; travel: string; financial: string; home_ties: string; documents: string }>(
    `SELECT identity, travel, financial, home_ties, documents
     FROM intake_processed WHERE case_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [caseId]
  );

  if (result.rows.length === 0) {
    return {
      totalScore: 0,
      completenessPercent: 0,
      documentCompleteness: 0,
      timelineConsistent: true,
      breakdown: {},
      canScore: false,
    };
  }

  const row = result.rows[0];
  const data = {
    identity: (typeof row.identity === "object" && row.identity ? row.identity : {}) as Record<string, unknown>,
    travel: (typeof row.travel === "object" && row.travel ? row.travel : {}) as Record<string, unknown>,
    financial: (typeof row.financial === "object" && row.financial ? row.financial : {}) as Record<string, unknown>,
    home_ties: (typeof row.home_ties === "object" && row.home_ties ? row.home_ties : {}) as Record<string, unknown>,
    documents: (typeof row.documents === "object" && row.documents ? row.documents : {}) as Record<string, unknown>,
  };

  const totalRequired = countRequired();
  let totalPopulated = 0;
  const breakdown: Record<string, { count: number; total: number; percent: number }> = {};

  for (const [domain, fields] of Object.entries(REQUIRED_FIELDS)) {
    const domainData = data[domain as keyof typeof data] ?? {};
    const count = countPopulated({ [domain]: domainData }, domain);
    totalPopulated += count;
    breakdown[domain] = {
      count,
      total: fields.length,
      percent: fields.length > 0 ? Math.round((count / fields.length) * 100) : 100,
    };
  }

  const completenessPercent = totalRequired > 0
    ? Math.round((totalPopulated / totalRequired) * 100)
    : 0;

  const documentCompleteness = getDocumentCompleteness(data.documents);
  const timelineConsistent = checkTimelineConsistency(data as unknown as Record<string, unknown>);

  const timelinePenalty = timelineConsistent ? 0 : 10;
  const totalScore = Math.max(0, Math.min(100, completenessPercent - timelinePenalty));

  const hasDs160Structure = !!(data.identity as Record<string, unknown>)?.raw;
  const minCompleteness = hasDs160Structure ? 80 : 95;

  return {
    totalScore,
    completenessPercent,
    documentCompleteness,
    timelineConsistent,
    breakdown,
    canScore: completenessPercent >= minCompleteness,
  };
}
