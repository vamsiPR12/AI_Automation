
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

export async function getLeadBySessionId(sessionId: string) {
  return prisma.lead.findUnique({
    where: {
      sessionId,
    },
  });
}

export async function getAllLeads() {
  return prisma.lead.findMany({
    orderBy: {
      createdAt: "desc",
    },
  });
}
