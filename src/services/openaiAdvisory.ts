/**
 * OpenAI contextual analysis for immigration risk advisory.
 * Architecture: AI assists analysis; engine controls scoring weights.
 * LLM output is advisory only — never used for approval probability.
 */

import { getFirstDecryptedKey } from "./apiKey.js";
import { logger } from "../lib/logger.js";

export interface AdvisoryContext {
  subScores: Record<string, number>;
  riskBand: string;
  riskScore: number;
  redFlags: string[];
  consistencyCount: number;
}

const MODEL = "gpt-4o";
const TIMEOUT_MS = 15000;

function buildPrompt(ctx: AdvisoryContext): string {
  return `You are an immigration risk intelligence analyst. Provide structured advisory output based on the following case metrics. Do NOT suggest approval or refusal probability — that is determined by the scoring engine. Your role is pattern interpretation and context analysis only.

Case metrics (engine-computed, do not override):
- Financial sub-score: ${ctx.subScores.financial ?? "—"}/100
- Travel sub-score: ${ctx.subScores.travel ?? "—"}/100
- Home ties sub-score: ${ctx.subScores.home_ties ?? "—"}/100
- Documentation sub-score: ${ctx.subScores.documentation ?? "—"}/100
- Risk band: ${ctx.riskBand}
- Risk score: ${ctx.riskScore}/100
- Red flags: ${ctx.redFlags.length ? ctx.redFlags.join(", ") : "None"}
- Unresolved consistency findings: ${ctx.consistencyCount}

Respond with a valid JSON object only (no markdown, no explanation):
{
  "strengths": ["string1", "string2"],
  "weaknesses": ["string1", "string2"],
  "embassy_sensitivity_notes": ["string1", "string2"],
  "strategic_recommendations": ["string1", "string2"]
}

Each array must have 1–4 concise strings. Be specific to the metrics. Do not invent approval/refusal percentages.`;
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const codeBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = codeBlock ? codeBlock[1].trim() : trimmed;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}") + 1;
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end)) as unknown;
  } catch {
    return null;
  }
}

export interface OpenAIAdvisoryResult {
  strengths: string[];
  weaknesses: string[];
  embassy_sensitivity_notes: string[];
  strategic_recommendations: string[];
}

function validate(result: unknown): OpenAIAdvisoryResult | null {
  if (!result || typeof result !== "object") return null;
  const o = result as Record<string, unknown>;
  const arr = (v: unknown): string[] =>
    Array.isArray(v) && v.every((x) => typeof x === "string") ? v.map(String) : [];
  const strengths = arr(o.strengths);
  const weaknesses = arr(o.weaknesses);
  const notes = arr(o.embassy_sensitivity_notes);
  const recs = arr(o.strategic_recommendations);
  if (strengths.length === 0 && weaknesses.length === 0) return null;
  return {
    strengths: strengths.length ? strengths : ["Case under review."],
    weaknesses: weaknesses.length ? weaknesses : ["No major weaknesses identified."],
    embassy_sensitivity_notes: notes.length ? notes : ["Standard embassy evaluation applies."],
    strategic_recommendations: recs.length ? recs : ["Proceed with standard submission."],
  };
}

export async function fetchOpenAIAdvisory(ctx: AdvisoryContext): Promise<OpenAIAdvisoryResult | null> {
  const apiKey = await getFirstDecryptedKey("openai");
  if (!apiKey?.trim()) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content: buildPrompt(ctx) }],
        temperature: 0.3,
        max_tokens: 800,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const errBody = await res.text();
      logger.warn("OpenAI API error", { status: res.status, body: errBody.slice(0, 200) });
      return null;
    }

    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = extractJson(content);
    return validate(parsed);
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error) logger.warn("OpenAI request failed", { message: err.message });
    return null;
  }
}
