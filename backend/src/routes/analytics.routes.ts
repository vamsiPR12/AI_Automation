
import { Router } from "express";
import type { Request, Response } from "express";
import { getLeadAnalytics } from "../services/analytics.service.js";

const router = Router();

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

export default router;
