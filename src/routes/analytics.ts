import { Router, type Request, type Response } from "express";
import { query } from "../db/index.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getConsultantBiasMetrics } from "../services/consultantBias.js";
import { runDriftAnalysis, getDriftAlerts } from "../services/driftDetection.js";
import { runSimulation } from "../services/scenarioSimulation.js";
import { getRefusalTrends, getEmbassyStats, getDashboardKpis, getPassportCorridors } from "../services/analyticsTrends.js";
import { AppError } from "../middleware/errorHandler.js";

const router = Router();

router.use(requireAuth);

// Staff analytics (consultant+) — charts, maps, dashboard KPIs
router.get("/refusal-trends", requireRole(["consultant", "senior", "admin"]), async (req: Request, res: Response) => {
  const country = req.query.country as string | undefined;
  const visaType = req.query.visaType as string | undefined;
  const days = parseInt(String(req.query.days ?? 90), 10) || 90;
  const data = await getRefusalTrends({ country, visaType, days });
  res.json(data);
});

router.get("/embassy-stats", requireRole(["consultant", "senior", "admin"]), async (req: Request, res: Response) => {
  const country = req.query.country as string | undefined;
  const visaType = req.query.visaType as string | undefined;
  const data = await getEmbassyStats({ country, visaType });
  res.json(data);
});

router.get("/dashboard-kpis", requireRole(["consultant", "senior", "admin"]), async (_req: Request, res: Response) => {
  const data = await getDashboardKpis();
  res.json(data);
});

router.get("/passport-corridors", requireRole(["consultant", "senior", "admin"]), async (req: Request, res: Response) => {
  const nationality = req.query.nationality as string | undefined;
  const data = await getPassportCorridors(nationality);
  res.json(data);
});

router.use(requireRole(["senior", "admin"]));

router.get("/consultant-bias", async (_req: Request, res: Response) => {
  const metrics = await getConsultantBiasMetrics();
  res.json({ consultants: metrics });
});

router.get("/drift-alerts", async (req: Request, res: Response) => {
  const limit = Math.min(100, parseInt(String(req.query.limit ?? 50), 10) || 50);
  const alerts = await getDriftAlerts(limit);
  res.json({ alerts });
});

router.post("/drift-analysis", async (_req: Request, res: Response) => {
  const count = await runDriftAnalysis();
  res.json({ success: true, alertsGenerated: count });
});

router.post("/cases/:id/simulate", async (req: Request, res: Response) => {
  const { id } = req.params;
  const body = req.body as {
    financial?: Record<string, unknown>;
    travel?: Record<string, unknown>;
    home_ties?: Record<string, unknown>;
    documents?: Record<string, unknown>;
    embassyMultiplier?: number;
  };
  const caseResult = await query(`SELECT id FROM cases WHERE id = $1`, [id]);
  if (caseResult.rows.length === 0) {
    throw new AppError(404, "Case not found", "NOT_FOUND");
  }
  try {
    const result = await runSimulation(id, body);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Simulation failed";
    throw new AppError(400, message, "SIMULATION_FAILED");
  }
});

export default router;
