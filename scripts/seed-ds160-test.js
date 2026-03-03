#!/usr/bin/env node
/**
 * Seed a test case + applicant token for DS-160 form e2e testing.
 * Usage: node scripts/seed-ds160-test.js
 */

require("dotenv").config();
const crypto = require("crypto");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const TEST_APPLICANT_TOKEN = "test_applicant_ds160_1234567890abcdef1234567890abcdef12";

async function main() {
  const client = await pool.connect();
  try {
    await client.query(`DELETE FROM applicant_tokens WHERE token_hash = $1`, [
      hashToken(TEST_APPLICANT_TOKEN),
    ]);

    const caseRes = await client.query(
      `INSERT INTO cases (status) VALUES ('intake_pending') RETURNING id`
    );
    const caseId = caseRes.rows[0].id;

    const applicantToken = TEST_APPLICANT_TOKEN;
    const tokenHash = hashToken(applicantToken);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    await client.query(
      `INSERT INTO applicant_tokens (token_hash, case_id, expires_at)
       VALUES ($1, $2, $3)`,
      [tokenHash, caseId, expiresAt]
    );

    console.log("=== DS-160 Form Test Seed ===\n");
    console.log("Case ID:", caseId);
    console.log("Applicant Token:", applicantToken);
    console.log("\nTest URL: http://localhost:3000/access-cust/?token=" + applicantToken);
    console.log("(Or open ds160-form and set sessionStorage.visaintel_access_link_token = '" + applicantToken + "')");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
