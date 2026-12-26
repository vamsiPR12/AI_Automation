import { prisma } from "../lib/prisma.js";

export interface CreateFollowUpData {
  leadId: string;
  scheduledAt: Date;
  notes?: string | null;
}

const leadScope = (businessId: string, assignedToId?: string) => ({
  businessId,
  ...(assignedToId ? { assignedToId } : {}),
});

export async function createFollowUp(data: CreateFollowUpData) {
  return prisma.leadFollowUp.create({
    data: {
      leadId: data.leadId,
      scheduledAt: data.scheduledAt,
      notes: data.notes ?? null,
    },
  });
}

export async function getFollowUps(leadId: string, businessId: string, assignedToId?: string) {
  return prisma.leadFollowUp.findMany({
    where: { leadId, lead: { is: leadScope(businessId, assignedToId) } },
    orderBy: { scheduledAt: "asc" },
  });
}

export async function getPendingFollowUps(businessId: string, assignedToId?: string) {
  return prisma.leadFollowUp.findMany({
    where: { status: "pending", lead: { is: leadScope(businessId, assignedToId) } },
    include: {
      lead: { select: { id: true, customerName: true, location: true, leadStatus: true } },
    },
    orderBy: { scheduledAt: "asc" },
  });
}

export async function completeFollowUp(id: string, businessId: string, assignedToId?: string) {
  const result = await prisma.leadFollowUp.updateMany({
    where: { id, lead: { is: leadScope(businessId, assignedToId) } },
    data: { status: "completed", completedAt: new Date() },
  });
  if (result.count === 0) return null;
  return prisma.leadFollowUp.findFirst({ where: { id, lead: { is: leadScope(businessId, assignedToId) } } });
}

export async function cancelFollowUp(id: string, businessId: string, assignedToId?: string) {
  const result = await prisma.leadFollowUp.updateMany({
    where: { id, lead: { is: leadScope(businessId, assignedToId) } },
    data: { status: "cancelled", completedAt: null },
  });
  if (result.count === 0) return null;
  return prisma.leadFollowUp.findFirst({ where: { id, lead: { is: leadScope(businessId, assignedToId) } } });
}

export async function getOverdueFollowUps(businessId: string, assignedToId?: string) {
  return prisma.leadFollowUp.findMany({
    where: {
      status: "pending",
      scheduledAt: { lt: new Date() },
      lead: { is: leadScope(businessId, assignedToId) },
    },
    include: {
      lead: { select: { id: true, customerName: true, location: true, leadStatus: true } },
    },
    orderBy: { scheduledAt: "asc" },
  });
}
