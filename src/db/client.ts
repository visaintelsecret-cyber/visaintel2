import pg from "pg";
import { config } from "../config.js";
import { logger } from "../lib/logger.js";

// Render Postgres requires SSL; enable when DATABASE_SSL=true or URL suggests production (render.com)
// Render uses self-signed certs, so we allow them for dpg-* / render.com URLs
const urlRequiresSsl =
  config.databaseUrl.includes("render.com") || config.databaseUrl.includes("dpg-");
const useSsl = config.databaseSsl || urlRequiresSsl;
const isRenderDb = urlRequiresSsl;

const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  ssl: useSsl
    ? { rejectUnauthorized: !isRenderDb }
    : false,
});

pool.on("error", (err) => {
  logger.error("Unexpected database pool error", { err });
});

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  try {
    const result = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    if (config.nodeEnv === "development" && duration > 100) {
      logger.debug("Slow query", { text: text.slice(0, 80), duration });
    }
    return result;
  } catch (err) {
    logger.error("Query error", { text: text.slice(0, 80), err });
    throw err;
  }
}

export async function getClient(): Promise<pg.PoolClient> {
  return pool.connect();
}

export { pool };
