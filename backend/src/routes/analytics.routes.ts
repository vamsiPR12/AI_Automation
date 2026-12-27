import { Router } from "express";
import type { Response } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import {
  getLeadAnalytics,
  getLeadTrends,
  getHistoricalConversionAnalytics,
  getConversionPerformance,
  getCohortConversionAnalytics,
  getDashboardSummary,
} from "../services/analytics.service.js";

const router = Router();
router.use(authenticateToken);

const assignedToScope = (req: AuthenticatedRequest) =>
  req.user!.role === "sales_executive" ? req.user!.userId : undefined;

const parseDays = (value: unknown): number | null => {
  const days = Number(value ?? 30);
  return Number.isInteger(days) && days >= 1 && days <= 365 ? days : null;
};

router.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const analytics = await getLeadAnalytics(req.user!.businessId, assignedToScope(req));
    return res.status(200).json({ success: true, analytics });
  } catch (error) {
    console.error("Lead analytics error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve lead analytics" });
  }
});

router.get("/trends", async (req: AuthenticatedRequest, res: Response) => {
  const days = parseDays(req.query.days);
  if (days === null) return res.status(400).json({ success: false, error: "Days must be an integer between 1 and 365" });
  try {
    const trends = await getLeadTrends(req.user!.businessId, days, assignedToScope(req));
    return res.status(200).json({ success: true, trends });
  } catch (error) {
    console.error("Lead trends error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve lead trends" });
  }
});

router.get("/historical-conversions", async (req: AuthenticatedRequest, res: Response) => {
  const days = parseDays(req.query.days);
  if (days === null) return res.status(400).json({ success: false, error: "Days must be an integer between 1 and 365" });
  try {
    const analytics = await getHistoricalConversionAnalytics(req.user!.businessId, days, assignedToScope(req));
    return res.status(200).json({ success: true, analytics });
  } catch (error) {
    console.error("Historical conversion analytics error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve historical conversion analytics" });
  }
});

router.get("/conversion-performance", async (req: AuthenticatedRequest, res: Response) => {
  const days = parseDays(req.query.days);
  if (days === null) return res.status(400).json({ success: false, error: "Days must be an integer between 1 and 365" });
  try {
    const analytics = await getConversionPerformance(req.user!.businessId, days, assignedToScope(req));
    return res.status(200).json({ success: true, analytics });
  } catch (error) {
    console.error("Conversion performance error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve conversion performance" });
  }
});

router.get("/cohort-conversions", async (req: AuthenticatedRequest, res: Response) => {
  const days = parseDays(req.query.days);
  if (days === null) return res.status(400).json({ success: false, error: "Days must be an integer between 1 and 365" });
  try {
    const analytics = await getCohortConversionAnalytics(req.user!.businessId, days, assignedToScope(req));
    return res.status(200).json({ success: true, analytics });
  } catch (error) {
    console.error("Cohort conversion analytics error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve cohort conversion analytics" });
  }
});

router.get("/dashboard", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const summary = await getDashboardSummary(req.user!.businessId, assignedToScope(req));
    return res.status(200).json({ success: true, dashboard: summary });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve dashboard summary" });
  }
});

export default router;
