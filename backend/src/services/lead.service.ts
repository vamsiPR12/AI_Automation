import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";

export interface LeadData {
  sessionId: string;
  customer_name: string | null;
  businessId: string;
  customer_phone: string | null;
  budget_inr: number | null;
  location: string | null;
  property_type: string | null;
  lead_status: string;
  lead_score: number;
  lead_priority: string;
  lead_source?: string;
  next_question: string | null;
}

// Existing public AI-agent intake. Keep this separate from authenticated CRM routes.
export async function saveLead(data: LeadData) {
  const existingSessionLead = await prisma.lead.findUnique({ where: { sessionId: data.sessionId } });
  const existingPhoneLead = !existingSessionLead && data.customer_phone?.trim()
    ? await prisma.lead.findFirst({ where: { businessId: data.businessId, customerPhone: data.customer_phone.trim() } })
    : null;
  const existingLead = existingSessionLead ?? existingPhoneLead;

  if (existingLead) {
    return prisma.lead.update({
      where: { id: existingLead.id },
      data: {
        customerName: data.customer_name,
        customerPhone: data.customer_phone?.trim() || existingLead.customerPhone,
        budgetInr: data.budget_inr,
        location: data.location,
        propertyType: data.property_type,
        leadStatus: data.lead_status,
        leadScore: data.lead_score,
        leadPriority: data.lead_priority,
        nextQuestion: data.next_question,
      },
    });
  }

  return prisma.lead.create({
    data: {
      sessionId: data.sessionId,
      customerName: data.customer_name,
      customerPhone: data.customer_phone?.trim() || null,
      businessId: data.businessId,
      budgetInr: data.budget_inr,
      location: data.location,
      propertyType: data.property_type,
      leadStatus: data.lead_status,
      leadScore: data.lead_score,
      leadPriority: data.lead_priority,
      nextQuestion: data.next_question,
      leadSource: data.lead_source ?? "unknown",
    },
  });
}

export interface LeadFilters {
  businessId: string;
  page: number;
  limit: number;
  status?: string;
  priority?: string;
  search?: string;
  assignedToId?: string;
}

const leadInclude = {
  notes: { orderBy: { createdAt: "desc" as const } },
  activities: { orderBy: { changedAt: "desc" as const }, take: 1 },
};

type CrmLeadRecord = {
  id: string;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  location: string | null;
  propertyType: string | null;
  configuration: string | null;
  budgetInr: number | null;
  purchasePurpose: string | null;
  buyingTimeline: string | null;
  leadSource: string;
  leadScore: number;
  leadPriority: string;
  leadStatus: string;
  assignedToId: string | null;
  createdAt: Date;
  updatedAt: Date;
  notes: Array<{ id: string; text: string; author: string; createdAt: Date }>;
  activities: Array<{ changedAt: Date }>;
};

function toCrmLead(lead: CrmLeadRecord) {
  return {
    id: lead.id,
    name: lead.customerName ?? "",
    phone: lead.customerPhone ?? "",
    email: lead.customerEmail ?? "",
    location: lead.location ?? "",
    propertyType: lead.propertyType,
    configuration: lead.configuration,
    budget: lead.budgetInr,
    purchasePurpose: lead.purchasePurpose,
    buyingTimeline: lead.buyingTimeline,
    source: lead.leadSource,
    score: lead.leadScore,
    priority: lead.leadPriority,
    status: lead.leadStatus,
    assignedToId: lead.assignedToId,
    createdAt: lead.createdAt.toISOString(),
    lastActivityAt: (lead.activities[0]?.changedAt ?? lead.updatedAt).toISOString(),
    notes: lead.notes.map((note) => ({
      id: note.id,
      text: note.text,
      author: note.author,
      createdAt: note.createdAt.toISOString(),
    })),
    aiInsights: null,
  };
}

export async function getAllLeads(filters: LeadFilters) {
  const { businessId, page, limit, status, priority, search, assignedToId } = filters;
  const where = {
    businessId,
    ...(assignedToId ? { assignedToId } : {}),
    ...(status ? { leadStatus: status } : {}),
    ...(priority ? { leadPriority: priority } : {}),
    ...(search ? {
      OR: [
        { customerName: { contains: search, mode: "insensitive" as const } },
        { customerPhone: { contains: search, mode: "insensitive" as const } },
        { customerEmail: { contains: search, mode: "insensitive" as const } },
        { location: { contains: search, mode: "insensitive" as const } },
      ],
    } : {}),
  };
  const [leads, total] = await prisma.$transaction([
    prisma.lead.findMany({ where, include: leadInclude, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.lead.count({ where }),
  ]);
  return { leads: leads.map(toCrmLead), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getLeadById(id: string, businessId: string, assignedToId?: string) {
  const lead = await prisma.lead.findFirst({ where: { id, businessId, ...(assignedToId ? { assignedToId } : {}) }, include: { notes: { orderBy: { createdAt: "desc" } }, activities: { orderBy: { changedAt: "desc" } } } });
  return lead ? toCrmLead(lead) : null;
}

export interface CrmLeadInput {
  name: string;
  phone: string;
  email?: string | null;
  location?: string | null;
  propertyType?: string | null;
  configuration?: string | null;
  budget?: number | null;
  purchasePurpose?: string | null;
  buyingTimeline?: string | null;
  source?: string;
  priority?: string;
  status?: string;
  assignedToId?: string | null;
}

async function validateAssignee(assignedToId: string | null | undefined, businessId: string) {
  if (!assignedToId) return;
  const user = await prisma.user.findFirst({ where: { id: assignedToId, businessId, active: true }, select: { id: true } });
  if (!user) throw new Error("INVALID_ASSIGNEE");
}

export async function createCrmLead(input: CrmLeadInput, businessId: string) {
  await validateAssignee(input.assignedToId, businessId);
  const lead = await prisma.lead.create({
    data: {
      sessionId: randomUUID(),
      businessId,
      customerName: input.name.trim(),
      customerPhone: input.phone.trim(),
      customerEmail: input.email?.trim() || null,
      location: input.location?.trim() || null,
      propertyType: input.propertyType ?? null,
      configuration: input.configuration ?? null,
      budgetInr: input.budget ?? null,
      purchasePurpose: input.purchasePurpose ?? null,
      buyingTimeline: input.buyingTimeline ?? null,
      leadSource: input.source ?? "unknown",
      leadPriority: input.priority ?? "medium",
      leadStatus: input.status ?? "new",
      assignedToId: input.assignedToId ?? null,
    },
    include: { notes: true, activities: true },
  });
  await prisma.leadActivity.create({ data: { leadId: lead.id, previousStatus: null, newStatus: lead.leadStatus } });
  return getLeadById(lead.id, businessId);
}

export async function updateCrmLead(id: string, businessId: string, input: Partial<CrmLeadInput>) {
  await validateAssignee(input.assignedToId, businessId);
  const existing = await prisma.lead.findFirst({ where: { id, businessId }, select: { id: true } });
  if (!existing) return null;
  await prisma.lead.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { customerName: input.name.trim() } : {}),
      ...(input.phone !== undefined ? { customerPhone: input.phone.trim() } : {}),
      ...(input.email !== undefined ? { customerEmail: input.email?.trim() || null } : {}),
      ...(input.location !== undefined ? { location: input.location || null } : {}),
      ...(input.propertyType !== undefined ? { propertyType: input.propertyType } : {}),
      ...(input.configuration !== undefined ? { configuration: input.configuration } : {}),
      ...(input.budget !== undefined ? { budgetInr: input.budget } : {}),
      ...(input.purchasePurpose !== undefined ? { purchasePurpose: input.purchasePurpose } : {}),
      ...(input.buyingTimeline !== undefined ? { buyingTimeline: input.buyingTimeline } : {}),
      ...(input.source !== undefined ? { leadSource: input.source } : {}),
      ...(input.priority !== undefined ? { leadPriority: input.priority } : {}),
      ...(input.status !== undefined ? { leadStatus: input.status } : {}),
      ...(input.assignedToId !== undefined ? { assignedToId: input.assignedToId } : {}),
    },
  });
  return getLeadById(id, businessId);
}

export async function updateLeadStatus(id: string, businessId: string, status: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.lead.findFirst({ where: { id, businessId } });
    if (!existing) return null;
    if (existing.leadStatus === status) return existing;
    await tx.lead.update({ where: { id }, data: { leadStatus: status } });
    await tx.leadActivity.create({ data: { leadId: id, previousStatus: existing.leadStatus, newStatus: status } });
    const refreshed = await tx.lead.findFirst({
      where: { id, businessId },
      include: { notes: { orderBy: { createdAt: "desc" } }, activities: { orderBy: { changedAt: "desc" } } },
    });
    return refreshed ? toCrmLead(refreshed) : null;
  });
}

export async function deleteLead(id: string, businessId: string) {
  const existing = await prisma.lead.findFirst({ where: { id, businessId }, select: { id: true } });
  if (!existing) return false;
  await prisma.lead.delete({ where: { id } });
  return true;
}

export async function addLeadNote(id: string, businessId: string, text: string, author: string, assignedToId?: string) {
  const lead = await prisma.lead.findFirst({ where: { id, businessId, ...(assignedToId ? { assignedToId } : {}) }, select: { id: true } });
  if (!lead) return null;
  await prisma.leadNote.create({ data: { leadId: id, text, author } });
  return getLeadById(id, businessId);
}

function toActivity(leadId: string, leadName: string, activity: { id: string; previousStatus: string | null; newStatus: string; changedAt: Date }) {
  return {
    id: activity.id, leadId, leadName,
    type: activity.newStatus === "qualified" ? "lead_qualified" : "lead_updated",
    description: activity.previousStatus ? `Status changed from ${activity.previousStatus} to ${activity.newStatus}` : `Lead created with status ${activity.newStatus}`,
    actor: "System", createdAt: activity.changedAt,
  };
}

export async function getLeadActivities(leadId: string, businessId: string, assignedToId?: string) {
  const lead = await prisma.lead.findFirst({ where: { id: leadId, businessId, ...(assignedToId ? { assignedToId } : {}) }, include: { activities: { orderBy: { changedAt: "desc" } }, notes: { orderBy: { createdAt: "desc" } } } });
  if (!lead) return null;
  const statusEvents = lead.activities.map((a) => toActivity(lead.id, lead.customerName ?? "Unknown lead", a));
  const noteEvents = lead.notes.map((n) => ({ id: n.id, leadId: lead.id, leadName: lead.customerName ?? "Unknown lead", type: "note_added", description: n.text, actor: n.author, createdAt: n.createdAt }));
  return [...statusEvents, ...noteEvents].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function getRecentLeadActivities(businessId: string, limit = 10, assignedToId?: string) {
  const [activities, notes] = await Promise.all([
    prisma.leadActivity.findMany({ where: { lead: { businessId, ...(assignedToId ? { assignedToId } : {}) } }, take: limit, orderBy: { changedAt: "desc" }, include: { lead: { select: { id: true, customerName: true } } } }),
    prisma.leadNote.findMany({ where: { lead: { businessId } }, take: limit, orderBy: { createdAt: "desc" }, include: { lead: { select: { id: true, customerName: true } } } }),
  ]);
  const events = [
    ...activities.map((a) => toActivity(a.lead.id, a.lead.customerName ?? "Unknown lead", a)),
    ...notes.map((n) => ({ id: n.id, leadId: n.lead.id, leadName: n.lead.customerName ?? "Unknown lead", type: "note_added", description: n.text, actor: n.author, createdAt: n.createdAt })),
  ];
  return events.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
}

export async function importCrmLeads(inputs: CrmLeadInput[], businessId: string) {
  let imported = 0;
  let skipped = 0;
  for (const input of inputs) {
    try {
      await createCrmLead(input, businessId);
      imported++;
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") skipped++;
      else throw error;
    }
  }
  return { imported, skipped };
}
