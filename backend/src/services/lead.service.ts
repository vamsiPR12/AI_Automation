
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

export async function saveLead(data: LeadData) {
  // 1. Check whether this session already has a lead
  const existingSessionLead = await prisma.lead.findUnique({
    where: {
      sessionId: data.sessionId,
    },
  });

  // 2. If no session match, check phone number within this business
  const existingPhoneLead =
    !existingSessionLead && data.customer_phone?.trim()
      ? await prisma.lead.findFirst({
          where: {
            businessId: data.businessId,
            customerPhone: data.customer_phone.trim(),
          },
        })
      : null;

  // 3. Identify the existing lead
  const existingLead = existingSessionLead ?? existingPhoneLead;

  // 4. Update existing lead or create a new one
  if (existingLead) {
    return await prisma.lead.update({
      where: {
        id: existingLead.id,
      },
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

  return await prisma.lead.create({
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
  customerPhone?: string | null;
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
  return prisma.$transaction(async (tx) => {
    // 1. Find the existing lead
    const existingLead = await tx.lead.findUnique({
      where: { id },
    });

    if (!existingLead) {
      throw new Error("LEAD_NOT_FOUND");
    }

    // 2. Avoid recording duplicate status changes
    if (existingLead.leadStatus === status) {
      return existingLead;
    }

    // 3. Update lead status
    const updatedLead = await tx.lead.update({
      where: { id },
      data: {
        leadStatus: status,
      },
    });

    // 4. Record status change
    await tx.leadActivity.create({
      data: {
        leadId: id,
        previousStatus: existingLead.leadStatus,
        newStatus: status,
      },
    });

    // 5. Return updated lead
    return updatedLead;
  });
}


export async function deleteLead(id: string) {
  return prisma.lead.delete({
    where: { id },
  });
}



export async function getLeadActivities(leadId: string) {
  // Check whether the lead exists
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    select: { id: true },
  });

  if (!lead) {
    return null;
  }

  // Retrieve activity history
  const activities = await prisma.leadActivity.findMany({
    where: {
      leadId,
    },
    orderBy: {
      changedAt: "desc",
    },
  });

  return activities;
}


export async function getRecentLeadActivities(limit: number = 10) {
  return prisma.leadActivity.findMany({
    take: limit,
    orderBy: {
      changedAt: "desc",
    },
    include: {
      lead: {
        select: {
          id: true,
          customerName: true,
          location: true,
          leadSource: true,
          leadStatus: true,
        },
      },
    },
  });
}


export async function getLeadTrends(days: number = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const leads = await prisma.lead.findMany({
    where: {
      createdAt: {
        gte: startDate,
      },
    },
    select: {
      createdAt: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  const dailyCounts: Record<string, number> = {};
  const monthlyCounts: Record<string, number> = {};

  for (const lead of leads) {
    const date = lead.createdAt.toISOString().slice(0, 10);
    const month = date.slice(0, 7);

    dailyCounts[date] = (dailyCounts[date] ?? 0) + 1;
    monthlyCounts[month] = (monthlyCounts[month] ?? 0) + 1;
  }

  return {
    daily: Object.entries(dailyCounts).map(([date, count]) => ({
      date,
      count,
    })),
    monthly: Object.entries(monthlyCounts).map(([month, count]) => ({
      month,
      count,
    })),
    totalLeads: leads.length,
    periodDays: days,
  };
}


export async function getDashboardSummary() {
  const [
    totalLeads,
    newLeads,
    interestedLeads,
    qualifiedLeads,
    contactedLeads,
    convertedLeads,
    lostLeads,
  ] = await Promise.all([
    prisma.lead.count(),
    prisma.lead.count({ where: { leadStatus: "new" } }),
    prisma.lead.count({ where: { leadStatus: "interested" } }),
    prisma.lead.count({ where: { leadStatus: "qualified" } }),
    prisma.lead.count({ where: { leadStatus: "contacted" } }),
    prisma.lead.count({ where: { leadStatus: "converted" } }),
    prisma.lead.count({ where: { leadStatus: "lost" } }),
  ]);

  const conversionRate =
    totalLeads > 0
      ? Number(((convertedLeads / totalLeads) * 100).toFixed(2))
      : 0;

  return {
    totalLeads,
    new: newLeads,
    interested: interestedLeads,
    qualified: qualifiedLeads,
    contacted: contactedLeads,
    converted: convertedLeads,
    lost: lostLeads,
    conversionRate,
  };
}
