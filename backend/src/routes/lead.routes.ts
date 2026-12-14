
import { Router } from "express";
import type { Request, Response } from "express";
import {
  getAllLeads,
  getLeadById,
  updateLead,
  updateLeadStatus,
  deleteLead,
  getLeadActivities,
  getRecentLeadActivities,
  getLeadTrends,
  getDashboardSummary,
} from "../services/lead.service.js";


const router = Router();

// GET all leads with filtering and pagination
router.get("/", async (req: Request, res: Response) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        error: "Page must be positive and limit must be between 1 and 100",
      });
    }

    const status =
      typeof req.query.status === "string"
        ? req.query.status.trim()
        : undefined;

    const priority =
      typeof req.query.priority === "string"
        ? req.query.priority.trim()
        : undefined;

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : undefined;

    const result = await getAllLeads({
      page,
      limit,
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(search ? { search } : {}),
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get leads error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve leads",
    });
  }
});

// GET recent activities across all leads
router.get("/recent-activities", async (req: Request, res: Response) => {
  try {
    const limit = Number(req.query.limit ?? 10);

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        error: "Limit must be an integer between 1 and 100",
      });
    }

    const activities = await getRecentLeadActivities(limit);

    return res.status(200).json({
      success: true,
      totalActivities: activities.length,
      activities,
    });
  } catch (error) {
    console.error("Recent lead activities error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve recent lead activities",
    });
  }
});

//get lead trends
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
    console.error("Get lead trends error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve lead trends",
    });
  }
});


// GET dashboard summary
router.get("/dashboard", async (_req: Request, res: Response) => {
  try {
    const dashboard = await getDashboardSummary();

    return res.status(200).json({
      success: true,
      dashboard,
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve dashboard summary",
    });
  }
});


router.get("/:id/activities", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        error: "Valid lead UUID is required",
      });
    }

    const activities = await getLeadActivities(id);

    if (activities === null) {
      return res.status(404).json({
        success: false,
        error: "Lead not found",
      });
    }

    return res.status(200).json({
      success: true,
      totalActivities: activities.length,
      activities,
    });
  } catch (error) {
    console.error("Get lead activities error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve lead activities",
    });
  }
});

// GET one lead by database ID
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

if (typeof id !== "string" || !id.trim()) {
  return res.status(400).json({
    success: false,
    error: "Valid lead ID is required",
  });
}

    const lead = await getLeadById(id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        error: "Lead not found",
      });
    }

    return res.status(200).json({
      success: true,
      lead,
    });
  } catch (error) {
    console.error("Get lead error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve lead",
    });
  }
});


const allowedStatuses = [
  "new",
  "interested",
  "qualified",
  "contacted",
  "converted",
  "closed",
];

const isValidUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

// PATCH: Update lead details
router.patch("/:id", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        error: "Valid lead UUID is required",
      });
    }

    const {
      customerName,
      budgetInr,
      location,
      propertyType,
      nextQuestion,
    } = req.body ?? {};

    const allowedFields = [
      "customerName",
      "budgetInr",
      "location",
      "propertyType",
      "nextQuestion",
    ];

    if (
      typeof req.body !== "object" ||
      req.body === null ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length === 0 ||
      Object.keys(req.body).some((key) => !allowedFields.includes(key))
    ) {
      return res.status(400).json({
        success: false,
        error: "Provide at least one valid field to update",
      });
    }

    if (
      customerName !== undefined &&
      customerName !== null &&
      typeof customerName !== "string"
    ) {
      return res.status(400).json({ success: false, error: "customerName must be a string or null" });
    }

    if (
      budgetInr !== undefined &&
      budgetInr !== null &&
      (!Number.isInteger(budgetInr) || budgetInr < 0)
    ) {
      return res.status(400).json({ success: false, error: "budgetInr must be a non-negative integer or null" });
    }

    if (
      location !== undefined &&
      location !== null &&
      typeof location !== "string"
    ) {
      return res.status(400).json({ success: false, error: "location must be a string or null" });
    }

    if (
      propertyType !== undefined &&
      propertyType !== null &&
      typeof propertyType !== "string"
    ) {
      return res.status(400).json({ success: false, error: "propertyType must be a string or null" });
    }

    if (
      nextQuestion !== undefined &&
      nextQuestion !== null &&
      typeof nextQuestion !== "string"
    ) {
      return res.status(400).json({ success: false, error: "nextQuestion must be a string or null" });
    }

    const lead = await updateLead(id, {
      ...(customerName !== undefined ? { customerName } : {}),
      ...(budgetInr !== undefined ? { budgetInr } : {}),
      ...(location !== undefined ? { location } : {}),
      ...(propertyType !== undefined ? { propertyType } : {}),
      ...(nextQuestion !== undefined ? { nextQuestion } : {}),
    });

    return res.status(200).json({ success: true, lead });
  } catch (error) {
    console.error("Update lead error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return res.status(404).json({ success: false, error: "Lead not found" });
    }

    return res.status(500).json({ success: false, error: "Unable to update lead" });
  }
});

// PATCH: Change lead status
router.patch("/:id/status", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        error: "Valid lead UUID is required",
      });
    }

    const { status } = req.body ?? {};

    if (
      typeof status !== "string" ||
      !allowedStatuses.includes(status)
    ) {
      return res.status(400).json({
        success: false,
        error: `Status must be one of: ${allowedStatuses.join(", ")}`,
      });
    }

    const lead = await updateLeadStatus(id, status);

    return res.status(200).json({ success: true, lead });
  } catch (error) {
    console.error("Update lead status error:", error);

    if (
  error instanceof Error &&
  error.message === "LEAD_NOT_FOUND"
) {
  return res.status(404).json({
    success: false,
    error: "Lead not found",
  });
}

console.error("Update lead status error:", error);

return res.status(500).json({
  success: false,
  error: "Unable to update lead status",
});
  }
});

// DELETE: Permanently delete a lead
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        error: "Valid lead UUID is required",
      });
    }

    await deleteLead(id);

    return res.status(200).json({
      success: true,
      message: "Lead deleted successfully",
    });
  } catch (error) {
    console.error("Delete lead error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return res.status(404).json({ success: false, error: "Lead not found" });
    }

    return res.status(500).json({ success: false, error: "Unable to delete lead" });
  }
});







export default router;
