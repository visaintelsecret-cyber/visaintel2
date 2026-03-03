import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

function getKey(): Buffer {
  const secret =
    process.env.ENCRYPTION_KEY ??
    (process.env.NODE_ENV === "production" ? undefined : process.env.JWT_SECRET ?? "dev-key-change-in-production-32bytes!!");
  if (!secret || (process.env.NODE_ENV === "production" && secret.includes("change-in-production"))) {
    throw new Error("ENCRYPTION_KEY must be set in production (min 32 bytes)");
  }
  return crypto.scryptSync(secret, "visaintel-salt", KEY_LENGTH);
}

export function encrypt(plaintext: Buffer | string): Buffer {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const data = typeof plaintext === "string" ? Buffer.from(plaintext, "utf8") : plaintext;
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

export function decrypt(ciphertext: Buffer): Buffer {
  const key = getKey();
  const iv = ciphertext.subarray(0, IV_LENGTH);
  const authTag = ciphertext.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = ciphertext.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}
