import "express-async-errors";
import express from "express";
import path from "path";
import fs from "fs";
import cors from "cors";
import helmet from "helmet";
import YAML from "yaml";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { requestLogger, errorHandler } from "./middleware/index.js";
import { healthCheck } from "./routes/health.js";
import { metricsHandler } from "./routes/metrics.js";
import authRouter from "./routes/auth.js";
import applicantTokensRouter from "./routes/applicantTokens.js";
import casesRouter from "./routes/cases.js";
import intakeRouter from "./routes/intake.js";
import modelVersionsRouter from "./routes/modelVersions.js";
import redFlagsRouter from "./routes/redFlags.js";
import similarityRouter from "./routes/similarity.js";
import analyticsRouter from "./routes/analytics.js";
import adminRouter from "./routes/admin.js";
import accessLinksRouter from "./routes/accessLinks.js";
import trainingIngestionsRouter from "./routes/trainingIngestions.js";
import liveUpdatesRouter from "./routes/liveUpdates.js";
import documentsRouter from "./routes/documents.js";

const rootDir = process.cwd();
const app = express();

app.use(helmet({ contentSecurityPolicy: config.nodeEnv === "production" }));
app.use(requestLogger);
app.use(
  cors({
    origin: config.nodeEnv === "development" ? true : process.env.CORS_ORIGIN,
    credentials: true,
  })
);
app.use(
  rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      const path = req.path ?? req.url ?? "";
      return (
        path === "/health" ||
        path === "/metrics" ||
        path.startsWith("/api-docs") ||
        path.startsWith("/api/openapi.json")
      );
    },
  })
);
app.use(express.json({ limit: "10mb" }));

app.get("/health", healthCheck);
app.get("/metrics", metricsHandler);

// API documentation — custom UI at /api-docs, OpenAPI spec at /api/openapi.json
const openapiPath = path.join(rootDir, "openapi.yaml");
const openapiYaml = fs.readFileSync(openapiPath, "utf8");
const openapiSpec = YAML.parse(openapiYaml);
app.get("/api/openapi.json", (_req, res) => res.json(openapiSpec));
app.get(["/api-docs", "/api-docs/"], (_req, res) =>
  res.sendFile(path.join(rootDir, "frontend", "api-docs", "index.html"))
);

app.use("/api/auth", authRouter);
app.use("/api/applicant-tokens", applicantTokensRouter);
app.use("/api/cases", casesRouter);
app.use("/api/intake", intakeRouter);
app.use("/api/intake/documents", documentsRouter);
app.use("/api/model-versions", modelVersionsRouter);
app.use("/api/red-flags", redFlagsRouter);
app.use("/api/similarity", similarityRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/access-links", accessLinksRouter);
app.use("/api/training-ingestions", trainingIngestionsRouter);
app.use("/api/live-updates", liveUpdatesRouter);

// Serve frontend static files (login, assessment, access-cust, etc.)
app.use(express.static(path.join(rootDir, "frontend")));

app.use(errorHandler);

export default app;
