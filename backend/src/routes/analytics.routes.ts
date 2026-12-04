import { Router } from "express";
import type { Request, Response } from "express";
import {
   getLeadAnalytics,
  getLeadTrends,
  getHistoricalConversionAnalytics,
  getConversionPerformance,
  getCohortConversionAnalytics,
  getDashboardSummary,
} from "../services/analytics.service.js";

const router = Router();

// GET overall lead analytics
router.get("/", async (_req: Request, res: Response) => {
  try {
    const analytics = await getLeadAnalytics();

    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    console.error("Lead analytics error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve lead analytics",
    });
  }
});


// GET daily and monthly lead trends
router.get("/trends", async (req: Request, res: Response) => {
  try {
    const days = Number(req.query.days ?? 30);

    if (
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365
    ) {
      return res.status(400).json({
        success: false,
        error: "Days must be an integer between 1 and 365",
      });
    }

    const trends = await getLeadTrends(days);

    return res.status(200).json({
      success: true,
      trends,
    });
  } catch (error) {
    console.error("Lead trends error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve lead trends",
    });
  }
});


// GET historical conversion analytics
router.get("/historical-conversions", async (req: Request, res: Response) => {
  try {
    const days = Number(req.query.days ?? 30);

    if (
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365
    ) {
      return res.status(400).json({
        success: false,
        error: "Days must be an integer between 1 and 365",
      });
    }

    const analytics = await getHistoricalConversionAnalytics(days);

    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    console.error("Historical conversion analytics error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve historical conversion analytics",
    });
  }
});



router.get("/conversion-performance", async (req: Request, res: Response) => {
  try {
    const days = Number(req.query.days ?? 30);

    if (
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365
    ) {
      return res.status(400).json({
        success: false,
        error: "Days must be an integer between 1 and 365",
      });
    }

    const analytics = await getConversionPerformance(days);

    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    console.error("Conversion performance error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve conversion performance",
    });
  }
});



router.get("/cohort-conversions", async (req: Request, res: Response) => {
  try {
    const days = Number(req.query.days ?? 30);

    if (
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365
    ) {
      return res.status(400).json({
        success: false,
        error: "Days must be an integer between 1 and 365",
      });
    }

    const analytics = await getCohortConversionAnalytics(days);

    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    console.error("Cohort conversion analytics error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve cohort conversion analytics",
    });
  }
});



router.get("/dashboard", async (_req: Request, res: Response) => {
  try {
    const summary = await getDashboardSummary();

    return res.status(200).json({
      success: true,
      dashboard: summary,
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve dashboard summary",
    });
  }
});


export default router;
