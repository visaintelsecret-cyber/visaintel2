import { query } from "../db/index.js";
import { encrypt, decrypt } from "./encryption.js";

export type ApiKeyProvider = "openai";

export interface ApiKeyRow {
  id: string;
  provider: string;
  name: string;
  encrypted_key: Buffer;
  key_preview: string;
  created_by: string | null;
  created_at: Date;
  last_used_at: Date | null;
}

export interface ApiKeyPublic {
  id: string;
  provider: string;
  name: string;
  keyPreview: string;
  createdAt: string;
  lastUsedAt: string | null;
}

function maskKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

export async function createApiKey(params: {
  provider: ApiKeyProvider;
  name: string;
  key: string;
  createdBy?: string;
}): Promise<{ id: string; keyPreview: string }> {
  const { provider, name, key, createdBy } = params;
  const trimmed = key.trim();
  if (!trimmed) throw new Error("API key is required");
  const keyPreview = maskKey(trimmed);
  const encrypted = encrypt(trimmed);

  const result = await query<{ id: string }>(
    `INSERT INTO api_keys (provider, name, encrypted_key, key_preview, created_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [provider, name.trim() || "Unnamed", encrypted, keyPreview, createdBy ?? null]
  );
  return { id: result.rows[0].id, keyPreview };
}

export async function listApiKeys(limit = 50, offset = 0): Promise<ApiKeyPublic[]> {
  const result = await query<ApiKeyRow>(
    `SELECT id, provider, name, key_preview, created_at, last_used_at
     FROM api_keys
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return result.rows.map((r) => ({
    id: r.id,
    provider: r.provider,
    name: r.name,
    keyPreview: r.key_preview,
    createdAt: r.created_at.toISOString(),
    lastUsedAt: r.last_used_at?.toISOString() ?? null,
  }));
}

export async function getDecryptedKey(id: string): Promise<string | null> {
  const result = await query<{ encrypted_key: Buffer }>(
    `SELECT encrypted_key FROM api_keys WHERE id = $1`,
    [id]
  );
  if (result.rows.length === 0) return null;
  const decrypted = decrypt(result.rows[0].encrypted_key);
  return decrypted.toString("utf8");
}

/** Get first decrypted key for a provider (e.g. for AI contextual analysis). */
export async function getFirstDecryptedKey(provider: ApiKeyProvider): Promise<string | null> {
  // Env fallback for local dev (OPENAI_API_KEY in .env — never commit)
  if (provider === "openai") {
    const envKey = process.env.OPENAI_API_KEY?.trim();
    if (envKey) return envKey;
  }
  const result = await query<{ id: string; encrypted_key: Buffer }>(
    `SELECT id, encrypted_key FROM api_keys WHERE provider = $1 ORDER BY created_at DESC LIMIT 1`,
    [provider]
  );
  if (result.rows.length === 0) return null;
  const decrypted = decrypt(result.rows[0].encrypted_key);
  return decrypted.toString("utf8");
}

export async function revokeApiKey(id: string): Promise<boolean> {
  const result = await query(
    `DELETE FROM api_keys WHERE id = $1`,
    [id]
  );
  return (result.rowCount ?? 0) > 0;
}
