
import { prisma } from "../lib/prisma.js";

export interface CreateFollowUpData {
  leadId: string;
  scheduledAt: Date;
  notes?: string | null;
}

export async function createFollowUp(data: CreateFollowUpData) {
  return prisma.leadFollowUp.create({
    data: {
      leadId: data.leadId,
      scheduledAt: data.scheduledAt,
      notes: data.notes ?? null,
    },
  });
}

export async function getFollowUps(leadId: string) {
  return prisma.leadFollowUp.findMany({
    where: { leadId },
    orderBy: { scheduledAt: "asc" },
  });
}

export async function getPendingFollowUps() {
  return prisma.leadFollowUp.findMany({
    where: {
      status: "pending",
    },
    include: {
      lead: {
        select: {
          id: true,
          customerName: true,
          location: true,
          //phone: true,
          leadStatus: true,
        },
      },
    },
    orderBy: {
      scheduledAt: "asc",
    },
  });
}


export async function completeFollowUp(id: string) {
  return prisma.leadFollowUp.update({
    where: { id },
    data: {
      status: "completed",
      completedAt: new Date(),
    },
  });
}

export async function cancelFollowUp(id: string) {
  return prisma.leadFollowUp.update({
    where: { id },
    data: {
      status: "cancelled",
      completedAt: null,
    },
  });
}


export async function getOverdueFollowUps() {
  return prisma.leadFollowUp.findMany({
    where: {
      status: "pending",
      scheduledAt: {
        lt: new Date(),
      },
    },
    include: {
      lead: {
        select: {
          id: true,
          customerName: true,
          location: true,
          leadStatus: true,
        },
      },
    },
    orderBy: {
      scheduledAt: "asc",
    },
  });
}
