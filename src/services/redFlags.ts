import { query } from "../db/index.js";

export interface RedFlag {
  id: string;
  flagId: string;
  severityWeight: number;
  description: string | null;
}

function getValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const p of parts) {
    if (current && typeof current === "object" && p in current) {
      current = (current as Record<string, unknown>)[p];
    } else {
      return undefined;
    }
  }
  return current;
}

function evalRule(rule: { field?: string; op?: string; value?: unknown }, data: Record<string, unknown>): boolean {
  const field = rule.field ?? "";
  const op = rule.op ?? "eq";
  const expected = rule.value;

  const [domain, key] = field.split(".");
  const domainData = (data[domain] ?? data) as Record<string, unknown>;
  const actual = key ? getValue(domainData, key) : getValue(data, field);

  switch (op) {
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "gte":
      return Number(actual) >= Number(expected);
    case "gt":
      return Number(actual) > Number(expected);
    case "lte":
      return Number(actual) <= Number(expected);
    case "lt":
      return Number(actual) < Number(expected);
    default:
      return false;
  }
}

export async function getRedFlagLibrary(): Promise<RedFlag[]> {
  const result = await query<{ id: string; flag_id: string; severity_weight: string; description: string | null }>(
    `SELECT id, flag_id, severity_weight, description FROM red_flag_library ORDER BY flag_id`
  );
  return result.rows.map((r) => ({
    id: r.id,
    flagId: r.flag_id,
    severityWeight: Number(r.severity_weight),
    description: r.description,
  }));
}

export async function evaluateRedFlags(
  caseId: string,
  intakeData: Record<string, unknown>,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- reserved for embassy-specific rules
  embassyCode: string = "default"
): Promise<{ triggered: Array<{ flagId: string; deduction: number }>; totalDeduction: number }> {
  const library = await query<{ flag_id: string; severity_weight: string; activation_rule: string | object }>(
    `SELECT flag_id, severity_weight, activation_rule FROM red_flag_library`
  );

  const triggered: Array<{ flagId: string; deduction: number }> = [];

  for (const flag of library.rows) {
    const rawRule = flag.activation_rule;
    const rule = (typeof rawRule === "string" ? JSON.parse(rawRule) : rawRule) as {
      field?: string;
      op?: string;
      value?: unknown;
    };
    const ruleWithDefaults = {
      field: rule.field ?? `financial.${flag.flag_id}`,
      op: rule.op ?? "eq",
      value: rule.value,
    };

    if (flag.flag_id === "sudden_unexplained_deposits") {
      ruleWithDefaults.field = "financial.deposit_spike_detected";
      ruleWithDefaults.value = true;
    } else if (flag.flag_id === "repetitive_short_term_refusals") {
      ruleWithDefaults.field = "travel.refusal_count";
      ruleWithDefaults.op = "gte";
      ruleWithDefaults.value = 2;
    } else if (flag.flag_id === "unverified_sponsor") {
      ruleWithDefaults.field = "financial.sponsor_verified";
      ruleWithDefaults.value = false;
    } else if (flag.flag_id === "insufficient_home_ties") {
      ruleWithDefaults.field = "home_ties.employment_tenure_years";
      ruleWithDefaults.op = "lt";
      ruleWithDefaults.value = 1;
    } else if (flag.flag_id === "weak_travel_progression") {
      ruleWithDefaults.field = "travel.weak_progression";
      ruleWithDefaults.value = true;
    }

    if (evalRule(ruleWithDefaults, intakeData)) {
      const deduction = Number(flag.severity_weight);
      triggered.push({ flagId: flag.flag_id, deduction });

      await query(
        `INSERT INTO case_red_flags (case_id, flag_id, severity_weight, deduction_applied)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (case_id, flag_id) DO NOTHING`,
        [caseId, flag.flag_id, flag.severity_weight, deduction]
      );
    }
  }

  const totalDeduction = triggered.reduce((sum, t) => sum + t.deduction, 0);
  return { triggered, totalDeduction };
}

export async function getCaseRedFlags(caseId: string): Promise<string[]> {
  const result = await query<{ flag_id: string }>(
    `SELECT flag_id FROM case_red_flags WHERE case_id = $1`,
    [caseId]
  );
  return result.rows.map((r) => r.flag_id);
}

export async function getTotalRedFlagDeduction(caseId: string): Promise<number> {
  const result = await query<{ total: string }>(
    `SELECT COALESCE(SUM(deduction_applied), 0) as total FROM case_red_flags WHERE case_id = $1`,
    [caseId]
  );
  return Number(result.rows[0]?.total ?? 0);
}
