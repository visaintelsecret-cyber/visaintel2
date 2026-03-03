#!/usr/bin/env node
/**
 * Verify DS-160 form submission → intake → risk scoring → AI model flow.
 * Confirms form data reaches backend, normalization works, and AI/model function correctly.
 *
 * Usage: node scripts/verify-form-ai-flow.js
 */

require("dotenv").config();
const crypto = require("crypto");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const DS160_PAYLOAD = {
  identity: {
    raw: {
      surnames: "Test",
      givenNames: "Applicant",
      dateOfBirth: "1990-01-15",
      birthCity: "Lagos",
      birthCountry: "NIGERIA",
      nationality: "NIGERIA",
      maritalStatus: "SINGLE",
      sex: "M",
      homeStreet1: "123 Test Street",
      homeCity: "Lagos",
      homeState: "Lagos",
      homeZip: "100001",
      permanentResidentCountry: "NIGERIA",
      primaryPhone: "+2348012345678",
      email: "test@example.com",
      issuedVisa: "no",
      refusedVisa: "no",
      beenInUS: "no",
      immigrantPetition: "no",
    },
    socialMedia: [],
    languages: ["ENGLISH"],
    countriesVisited: ["UNITED KINGDOM"],
  },
  travel: {
    location: "US",
    visaType: "B2",
    purpose: "TOURISM (B2)",
    travelPlans: "no",
    companions: [],
  },
  financial: {
    primaryOccupation: "EMPLOYED",
    employerName: "Test Corp",
    employerCountry: "NIGERIA",
  },
  home_ties: {
    fatherInUS: "no",
    motherInUS: "no",
    immediateRelatives: "no",
    otherRelatives: "no",
  },
  documents: {
    personal: [{ type: "Passport photo", fileCount: 1 }],
    passport: [{ type: "Biodata page", fileCount: 1 }],
    financial: [{ type: "Bank statement", fileCount: 1 }],
  },
};

async function main() {
  const client = await pool.connect();
  const results = { passed: [], failed: [] };

  try {
    console.log("=== Form + AI Flow Verification ===\n");

    // 1. Check model_versions configured
    const mvRes = await client.query(
      `SELECT id, version_id, weight_structure FROM model_versions ORDER BY release_date DESC LIMIT 1`
    );
    if (mvRes.rows.length === 0) {
      results.failed.push("model_versions: No model version configured. Run migrations.");
    } else {
      results.passed.push(`model_versions: v${mvRes.rows[0].version_id} configured`);
    }

    // 2. Create case + applicant token
    const caseRes = await client.query(
      `INSERT INTO cases (status) VALUES ('intake_pending') RETURNING id`
    );
    const caseId = caseRes.rows[0].id;
    const applicantToken = `verify_flow_${crypto.randomBytes(16).toString("hex")}`;
    const tokenHash = hashToken(applicantToken);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    await client.query(
      `INSERT INTO applicant_tokens (token_hash, case_id, expires_at) VALUES ($1, $2, $3)`,
      [tokenHash, caseId, expiresAt]
    );
    results.passed.push(`Case ${caseId} created with applicant token`);

    // 3. Simulate intake submit (insert raw + normalized)
    const rawStr = JSON.stringify(DS160_PAYLOAD);
    const hash = crypto.createHash("sha256").update(rawStr).digest("hex");

    await client.query(
      `INSERT INTO intake_raw_snapshots (case_id, raw_json, hash) VALUES ($1, $2, $3) RETURNING id`,
      [caseId, rawStr, hash]
    );

    const { normalizeIntake } = await import("../dist/services/intake.js");
    const normalized = normalizeIntake(DS160_PAYLOAD);

    const snapRes = await client.query(
      `SELECT id FROM intake_raw_snapshots WHERE case_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [caseId]
    );
    const snapshotId = snapRes.rows[0].id;
    await client.query(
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

    await client.query(`UPDATE cases SET status = 'scoring_complete' WHERE id = $1`, [caseId]);
    results.passed.push("Intake normalized and case transitioned to scoring_complete");

    // 4. Run risk scoring
    const { computeRiskScore } = await import("../dist/services/riskEngine.js");
    const scoreResult = await computeRiskScore(caseId, "default");
    results.passed.push(
      `Risk score: ${scoreResult.riskScore} (${scoreResult.riskBand}), confidence: ${scoreResult.confidenceIndex}`
    );

    // 5. Check case_scores written
    const csRes = await client.query(
      `SELECT risk_score, risk_band FROM case_scores WHERE case_id = $1`,
      [caseId]
    );
    if (csRes.rows.length === 0) {
      results.failed.push("case_scores: No score record written");
    } else {
      results.passed.push(`case_scores: Score ${csRes.rows[0].risk_score} stored`);
    }

    // 6. Run AI advisory
    const { generateAdvisory } = await import("../dist/services/aiAdvisory.js");
    await generateAdvisory(caseId);
    const advRes = await client.query(
      `SELECT id FROM case_ai_advisory WHERE case_id = $1`,
      [caseId]
    );
    if (advRes.rows.length === 0) {
      results.failed.push("case_ai_advisory: No advisory generated");
    } else {
      results.passed.push("case_ai_advisory: AI advisory generated");
    }

    // Cleanup (order matters for FK constraints)
    await client.query(`DELETE FROM case_ai_advisory WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM case_red_flags WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM consistency_findings WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM case_scores WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM intake_processed WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM intake_raw_snapshots WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM applicant_tokens WHERE case_id = $1`, [caseId]);
    await client.query(`DELETE FROM cases WHERE id = $1`, [caseId]);

    // Report
    console.log("PASSED:");
    results.passed.forEach((p) => console.log("  ✓", p));
    if (results.failed.length > 0) {
      console.log("\nFAILED:");
      results.failed.forEach((f) => console.log("  ✗", f));
      process.exit(1);
    }
    console.log("\n✓ All checks passed. Form → intake → risk model → AI flow is configured correctly.");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
