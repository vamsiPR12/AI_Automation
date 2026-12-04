
import { Router } from "express";
import type { Request, Response } from "express";
import {checkDatabaseConnection,prisma} from "../lib/prisma.js";
import {
  createFollowUp,
  getFollowUps,
  getPendingFollowUps,
  completeFollowUp,
  cancelFollowUp,
  getOverdueFollowUps,
} from "../services/followup.service.js";

const router = Router();

const isValidUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

// CREATE a follow-up
router.post("/", async (req: Request, res: Response) => {
  try {
    const { leadId, scheduledAt, notes } = req.body ?? {};

    if (
      typeof leadId !== "string" ||
      !isValidUuid(leadId)
    ) {
      return res.status(400).json({
        success: false,
        error: "Valid lead UUID is required",
      });
    }

    const scheduledDate = new Date(scheduledAt);

    if (
      typeof scheduledAt !== "string" ||
      !Number.isFinite(scheduledDate.getTime()) ||
      scheduledDate <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        error: "A valid future scheduledAt date is required",
      });
    }

    if (
      notes !== undefined &&
      notes !== null &&
      typeof notes !== "string"
    ) {
      return res.status(400).json({
        success: false,
        error: "Notes must be a string or null",
      });
    }

    const followUp = await createFollowUp({
      leadId,
      scheduledAt: scheduledDate,
      notes: notes ?? null,
    });

    return res.status(201).json({
      success: true,
      followUp,
    });
  } catch (error) {
    console.error("Create follow-up error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to create follow-up",
    });
  }
});

// GET pending follow-ups
router.get("/pending", async (_req: Request, res: Response) => {
  try {
    const followUps = await getPendingFollowUps();

    return res.status(200).json({
      success: true,
      totalFollowUps: followUps.length,
      followUps,
    });
  } catch (error) {
    console.error("Get pending follow-ups error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve pending follow-ups",
    });
  }
});

// GET follow-ups for a specific lead
router.get("/lead/:leadId", async (req: Request, res: Response) => {
  try {
    const leadId = req.params.leadId;

    if (typeof leadId !== "string" || !isValidUuid(leadId)) {
      return res.status(400).json({
        success: false,
        error: "Valid lead UUID is required",
      });
    }

    const followUps = await getFollowUps(leadId);

    return res.status(200).json({
      success: true,
      totalFollowUps: followUps.length,
      followUps,
    });
  } catch (error) {
    console.error("Get lead follow-ups error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve lead follow-ups",
    });
  }
});

// COMPLETE a follow-up
router.patch("/:id/complete", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        error: "Valid follow-up UUID is required",
      });
    }

    const followUp = await completeFollowUp(id);

    return res.status(200).json({
      success: true,
      followUp,
    });
  } catch (error) {
    console.error("Complete follow-up error:", error);

    return res.status(404).json({
      success: false,
      error: "Follow-up not found",
    });
  }
});

// CANCEL a follow-up
router.patch("/:id/cancel", async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        error: "Valid follow-up UUID is required",
      });
    }

    const followUp = await cancelFollowUp(id);

    return res.status(200).json({
      success: true,
      followUp,
    });
  } catch (error) {
    console.error("Cancel follow-up error:", error);

    return res.status(404).json({
      success: false,
      error: "Follow-up not found",
    });
  }
});

router.get("/overdue", async (_req: Request, res: Response) => {
  try {
    const followUps = await getOverdueFollowUps();

    return res.status(200).json({
      success: true,
      totalOverdue: followUps.length,
      followUps,
    });
  } catch (error) {
    console.error("Get overdue follow-ups error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve overdue follow-ups",
    });
  }
});


// temporary
router.get("/debug-db", async (_req: Request, res: Response) => {
  try {
    const result = await checkDatabaseConnection();
    return res.json(result);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Database check failed" });
  }
});

router.get("/debug-overdue", async (_req: Request, res: Response) => {
  try {
    const allPending = await prisma.leadFollowUp.findMany({
      where: { status: "pending" },
      select: {
        id: true,
        status: true,
        scheduledAt: true,
      },
    });

    const overdue = await prisma.leadFollowUp.findMany({
      where: {
        status: "pending",
        scheduledAt: { lt: new Date() },
      },
      select: {
        id: true,
        status: true,
        scheduledAt: true,
      },
    });

    return res.json({
      serverTime: new Date().toISOString(),
      allPending,
      overdue,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Debug query failed" });
  }
});

export default router;
