import { Router } from "express";
import type { Response } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import {
  addLeadNote, createCrmLead, deleteLead, getAllLeads, getLeadActivities,
  getLeadById, getRecentLeadActivities, importCrmLeads, updateCrmLead, updateLeadStatus,
} from "../services/lead.service.js";

const router = Router();
const allowedStatuses = ["new", "contacted", "interested", "qualified", "site_visit_scheduled", "negotiation", "converted", "lost"];
const allowedPriorities = ["low", "medium", "high"];
const allowedSources = ["website", "whatsapp", "phone", "property_portal", "referral", "social_media", "unknown"];
const isValidUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
const businessId = (req: AuthenticatedRequest) => req.user!.businessId;

const role = (req: AuthenticatedRequest) => req.user!.role;
const isSalesExecutive = (req: AuthenticatedRequest) => role(req) === "sales_executive";
const canManageLeads = (req: AuthenticatedRequest) =>
  ["business_owner", "administrator", "manager"].includes(role(req));
const requireLeadManager = (req: AuthenticatedRequest, res: Response) => {
  if (!canManageLeads(req)) {
    res.status(403).json({ success: false, error: "You do not have permission to perform this lead-management action" });
    return false;
  }
  return true;
};
const visibleAssignee = (req: AuthenticatedRequest) =>
  isSalesExecutive(req) ? req.user!.userId : undefined;
const respondError = (res: Response, error: unknown) => {
  if (error instanceof Error && error.message === "INVALID_ASSIGNEE") return res.status(400).json({ success: false, error: "Assigned salesperson does not belong to this business or is inactive" });
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return res.status(409).json({ success: false, error: "A lead with this phone number already exists in this business" });
  console.error("Lead API error:", error);
  return res.status(500).json({ success: false, error: "Unable to complete lead request" });
};

// All CRM lead routes require a valid login. The public AI intake route is mounted separately.
router.use(authenticateToken);

router.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 100);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 500) {
      return res.status(400).json({ success: false, error: "Invalid page or limit" });
    }
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const priority = typeof req.query.priority === "string" ? req.query.priority : undefined;
    const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
    const assigneeId = visibleAssignee(req);
    const result = await getAllLeads({
      businessId: businessId(req),
      page,
      limit,
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(search ? { search } : {}),
      ...(assigneeId ? { assignedToId: assigneeId } : {}),
    });
    return res.json({ success: true, data: result.leads, pagination: result.pagination });
  } catch (error) { return respondError(res, error); }
});

router.get("/recent-activities", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = Number(req.query.limit ?? 8);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return res.status(400).json({ success: false, error: "Limit must be between 1 and 100" });
    const activities = await getRecentLeadActivities(businessId(req), limit, visibleAssignee(req));
    return res.json({ success: true, data: activities });
  } catch (error) { return respondError(res, error); }
});

router.post("/import", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!requireLeadManager(req, res)) return;
    const leads = req.body?.leads;
    if (!Array.isArray(leads) || leads.length < 1 || leads.length > 500) return res.status(400).json({ success: false, error: "Provide between 1 and 500 leads" });
    for (const lead of leads) {
      if (!lead || typeof lead.name !== "string" || !lead.name.trim() || typeof lead.phone !== "string" || !/^\+?[\d\s-]{10,16}$/.test(lead.phone)) return res.status(400).json({ success: false, error: "Every lead must have a valid name and phone number" });
      if (lead.source !== undefined && !allowedSources.includes(lead.source)) return res.status(400).json({ success: false, error: "Invalid lead source" });
    }
    const result = await importCrmLeads(leads, businessId(req));
    return res.status(201).json({ success: true, data: result });
  } catch (error) { return respondError(res, error); }
});

router.get("/:id/activities", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    const activities = await getLeadActivities(id, businessId(req), visibleAssignee(req));
    if (!activities) return res.status(404).json({ success: false, error: "Lead not found" });
    return res.json({ success: true, data: activities });
  } catch (error) { return respondError(res, error); }
});

router.post("/:id/notes", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    const text = req.body?.text;
    if (typeof id !== "string" || !isValidUuid(id)) return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    if (typeof text !== "string" || !text.trim() || text.length > 5000) return res.status(400).json({ success: false, error: "Note must contain 1 to 5000 characters" });
    const lead = await addLeadNote(id, businessId(req), text.trim(), req.user!.userId, visibleAssignee(req));
    if (!lead) return res.status(404).json({ success: false, error: "Lead not found" });
    return res.status(201).json({ success: true, data: lead });
  } catch (error) { return respondError(res, error); }
});

router.get("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    const lead = await getLeadById(id, businessId(req), visibleAssignee(req));
    if (!lead) return res.status(404).json({ success: false, error: "Lead not found" });
    return res.json({ success: true, data: lead });
  } catch (error) { return respondError(res, error); }
});

router.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (isSalesExecutive(req) && body.assignedToId !== undefined && body.assignedToId !== req.user!.userId) {
      return res.status(403).json({ success: false, error: "Sales executives can only assign leads to themselves" });
    }
    if (typeof body.name !== "string" || !body.name.trim() || typeof body.phone !== "string" || !/^\+?[\d\s-]{10,16}$/.test(body.phone)) return res.status(400).json({ success: false, error: "Customer name and a valid phone number are required" });
    if (body.status !== undefined && !allowedStatuses.includes(body.status)) return res.status(400).json({ success: false, error: "Invalid lead status" });
    if (body.priority !== undefined && !allowedPriorities.includes(body.priority)) return res.status(400).json({ success: false, error: "Invalid lead priority" });
    if (body.source !== undefined && !allowedSources.includes(body.source)) return res.status(400).json({ success: false, error: "Invalid lead source" });
    if (body.budget !== undefined && body.budget !== null && (!Number.isSafeInteger(body.budget) || body.budget < 0)) return res.status(400).json({ success: false, error: "Budget must be a non-negative INR integer" });
    const lead = await createCrmLead(
      isSalesExecutive(req) ? { ...body, assignedToId: req.user!.userId } : body,
      businessId(req)
    );
    return res.status(201).json({ success: true, data: lead });
  } catch (error) { return respondError(res, error); }
});

router.patch("/:id/status", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    const status = req.body?.status;
    if (typeof id !== "string" || !isValidUuid(id)) return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    if (typeof status !== "string" || !allowedStatuses.includes(status)) return res.status(400).json({ success: false, error: "Invalid lead status" });
    const existingLead = await getLeadById(id, businessId(req), visibleAssignee(req));
    if (!existingLead) return res.status(404).json({ success: false, error: "Lead not found" });
    const lead = await updateLeadStatus(id, businessId(req), status);
    if (!lead) return res.status(404).json({ success: false, error: "Lead not found" });
    return res.json({ success: true, data: await getLeadById(id, businessId(req), visibleAssignee(req)) });
  } catch (error) { return respondError(res, error); }
});

router.patch("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    const body = req.body ?? {};
    const existingLead = await getLeadById(id, businessId(req), visibleAssignee(req));
    if (!existingLead) return res.status(404).json({ success: false, error: "Lead not found" });
    if (isSalesExecutive(req) && body.assignedToId !== undefined && body.assignedToId !== req.user!.userId) {
      return res.status(403).json({ success: false, error: "Sales executives can only assign leads to themselves" });
    }
    const allowed = ["name", "phone", "email", "location", "propertyType", "configuration", "budget", "purchasePurpose", "buyingTimeline", "source", "priority", "status", "assignedToId"];
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length === 0 || Object.keys(body).some((key) => !allowed.includes(key))) return res.status(400).json({ success: false, error: "Provide at least one supported field to update" });
    if (body.status !== undefined && !allowedStatuses.includes(body.status)) return res.status(400).json({ success: false, error: "Invalid lead status" });
    if (body.priority !== undefined && !allowedPriorities.includes(body.priority)) return res.status(400).json({ success: false, error: "Invalid lead priority" });
    if (body.source !== undefined && !allowedSources.includes(body.source)) return res.status(400).json({ success: false, error: "Invalid lead source" });
    if (body.budget !== undefined && body.budget !== null && (!Number.isSafeInteger(body.budget) || body.budget < 0)) return res.status(400).json({ success: false, error: "Budget must be a non-negative INR integer" });
    const lead = await updateCrmLead(id, businessId(req), body);
    if (!lead) return res.status(404).json({ success: false, error: "Lead not found" });
    return res.json({ success: true, data: lead });
  } catch (error) { return respondError(res, error); }
});

router.delete("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!requireLeadManager(req, res)) return;
    const id = req.params.id;
    if (typeof id !== "string" || !isValidUuid(id)) return res.status(400).json({ success: false, error: "Valid lead UUID is required" });
    const deleted = await deleteLead(id, businessId(req));
    if (!deleted) return res.status(404).json({ success: false, error: "Lead not found" });
    return res.json({ success: true, data: null });
  } catch (error) { return respondError(res, error); }
});

export default router;
