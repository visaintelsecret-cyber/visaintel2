import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1).default("postgres://visaintel:visaintel@localhost:5432/visaintel"),
  DATABASE_SSL: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  JWT_SECRET: z.string().min(16).default("dev-secret-change-in-production"),
  JWT_ACCESS_EXPIRY: z.string().default("15m"),
  JWT_REFRESH_EXPIRY: z.string().default("7d"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().positive().default(60000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  ENCRYPTION_KEY: z.string().min(32).optional(),
  CORS_ORIGIN: z.string().optional(),
});

function validateEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.issues
      .map((e) => `${String(e.path.join("."))}: ${e.message}`)
      .join("; ");
    throw new Error(`Environment validation failed: ${msg}`);
  }
  const nodeEnv = parsed.data.NODE_ENV;
  if (nodeEnv === "production") {
    const jwt = process.env.JWT_SECRET ?? "";
    const db = process.env.DATABASE_URL ?? "";
    const enc = process.env.ENCRYPTION_KEY ?? "";
    if (!jwt || jwt.includes("change") || jwt.includes("dev-")) {
      throw new Error("Production requires valid JWT_SECRET; do not use dev defaults");
    }
    if (!db || db.includes("localhost") || db.includes("change")) {
      throw new Error("Production requires valid DATABASE_URL; do not use localhost or dev defaults");
    }
    if (!enc || enc.length < 32 || enc.includes("change-me")) {
      throw new Error("Production requires valid ENCRYPTION_KEY (min 32 bytes); do not use dev defaults");
    }
  }
  return parsed.data;
}

const env = validateEnv();

export const config = {
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  databaseSsl: env.DATABASE_SSL ?? false,
  jwt: {
    secret: env.JWT_SECRET,
    accessExpiry: env.JWT_ACCESS_EXPIRY,
    refreshExpiry: env.JWT_REFRESH_EXPIRY,
  },
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
  },
} as const;
