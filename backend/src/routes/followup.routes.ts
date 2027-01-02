import { Router } from "express";
import type { Response } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";
import {
  createFollowUp,
  getFollowUps,
  getPendingFollowUps,
  completeFollowUp,
  cancelFollowUp,
  getOverdueFollowUps,
} from "../services/followup.service.js";

const router = Router();
router.use(authenticateToken);

const isValidUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

const assignedToScope = (req: AuthenticatedRequest) =>
  req.user!.role === "sales_executive" ? req.user!.userId : undefined;

router.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { leadId, scheduledAt, notes } = req.body ?? {};
    if (typeof leadId !== "string" || !isValidUuid(leadId)) {
      return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    }
    const scheduledDate = new Date(scheduledAt);
    if (typeof scheduledAt !== "string" || !Number.isFinite(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      return res.status(400).json({ success: false, error: "A valid future scheduledAt date is required" });
    }
    if (notes !== undefined && notes !== null && typeof notes !== "string") {
      return res.status(400).json({ success: false, error: "Notes must be a string or null" });
    }

    const lead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        businessId: req.user!.businessId,
        ...(assignedToScope(req) ? { assignedToId: assignedToScope(req) } : {}),
      },
      select: { id: true },
    });
    if (!lead) return res.status(404).json({ success: false, error: "Lead not found" });

    const followUp = await createFollowUp({ leadId, scheduledAt: scheduledDate, notes: notes ?? null });
    return res.status(201).json({ success: true, followUp });
  } catch (error) {
    console.error("Create follow-up error:", error);
    return res.status(500).json({ success: false, error: "Unable to create follow-up" });
  }
});

router.get("/pending", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const followUps = await getPendingFollowUps(req.user!.businessId, assignedToScope(req));
    return res.status(200).json({ success: true, totalFollowUps: followUps.length, followUps });
  } catch (error) {
    console.error("Get pending follow-ups error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve pending follow-ups" });
  }
});

router.get("/lead/:leadId", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const leadId = req.params.leadId;
    if (typeof leadId !== "string" || !isValidUuid(leadId)) {
      return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    }
    const followUps = await getFollowUps(leadId, req.user!.businessId, assignedToScope(req));
    return res.status(200).json({ success: true, totalFollowUps: followUps.length, followUps });
  } catch (error) {
    console.error("Get lead follow-ups error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve lead follow-ups" });
  }
});

router.patch("/:id/complete", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({ success: false, error: "Valid follow-up UUID is required" });
    }
    const followUp = await completeFollowUp(id, req.user!.businessId, assignedToScope(req));
    if (!followUp) return res.status(404).json({ success: false, error: "Follow-up not found" });
    return res.status(200).json({ success: true, followUp });
  } catch (error) {
    console.error("Complete follow-up error:", error);
    return res.status(500).json({ success: false, error: "Unable to complete follow-up" });
  }
});

router.patch("/:id/cancel", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) {
      return res.status(400).json({ success: false, error: "Valid follow-up UUID is required" });
    }
    const followUp = await cancelFollowUp(id, req.user!.businessId, assignedToScope(req));
    if (!followUp) return res.status(404).json({ success: false, error: "Follow-up not found" });
    return res.status(200).json({ success: true, followUp });
  } catch (error) {
    console.error("Cancel follow-up error:", error);
    return res.status(500).json({ success: false, error: "Unable to cancel follow-up" });
  }
});

router.get("/overdue", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const followUps = await getOverdueFollowUps(req.user!.businessId, assignedToScope(req));
    return res.status(200).json({ success: true, totalOverdue: followUps.length, followUps });
  } catch (error) {
    console.error("Get overdue follow-ups error:", error);
    return res.status(500).json({ success: false, error: "Unable to retrieve overdue follow-ups" });
  }
});

export default router;
