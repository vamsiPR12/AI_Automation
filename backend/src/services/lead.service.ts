
import { prisma } from "../lib/prisma.js";

export interface LeadData {
  sessionId: string;
  customer_name: string | null;
  budget_inr: number | null;
  location: string | null;
  property_type: string | null;
  lead_status: string;
  lead_score: number;
  lead_priority: string;
  lead_source?: string;
  next_question: string | null;
}

export async function saveLead(data: LeadData) {
  const lead = await prisma.lead.upsert({
    where: {
      sessionId: data.sessionId,
    },

    create: {
      sessionId: data.sessionId,
      customerName: data.customer_name,
      budgetInr: data.budget_inr,
      location: data.location,
      propertyType: data.property_type,
      leadStatus: data.lead_status,
      leadScore: data.lead_score,
      leadPriority: data.lead_priority,
      nextQuestion: data.next_question,
      leadSource: data.lead_source ?? "unknown",
    },

    update: {
      customerName: data.customer_name,
      budgetInr: data.budget_inr,
      location: data.location,
      propertyType: data.property_type,
      leadStatus: data.lead_status,
      leadScore: data.lead_score,
      leadPriority: data.lead_priority,
      nextQuestion: data.next_question,
    },
  });

  return lead;
}


export interface LeadFilters {
  page: number;
  limit: number;
  status?: string;
  priority?: string;
  search?: string;
}

export async function getAllLeads(filters: LeadFilters) {
  const { page, limit, status, priority, search } = filters;

  const where = {
    ...(status ? { leadStatus: status } : {}),
    ...(priority ? { leadPriority: priority } : {}),
    ...(search
      ? {
          OR: [
            {
              customerName: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              location: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {}),
  };

  const [leads, total] = await prisma.$transaction([
    prisma.lead.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    leads,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getLeadById(id: string) {
  return prisma.lead.findUnique({
    where: { id },
  });
}

export interface UpdateLeadData {
  customerName?: string | null;
  budgetInr?: number | null;
  location?: string | null;
  propertyType?: string | null;
  nextQuestion?: string | null;
}

export async function updateLead(
  id: string,
  data: UpdateLeadData
) {
  return prisma.lead.update({
    where: { id },
    data,
  });
}

export async function updateLeadStatus(
  id: string,
  status: string
) {
  return prisma.lead.update({
    where: { id },
    data: {
      leadStatus: status,
    },
  });
}

export async function deleteLead(id: string) {
  return prisma.lead.delete({
    where: { id },
  });
}


