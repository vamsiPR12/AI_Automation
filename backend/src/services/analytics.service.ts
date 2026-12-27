import { prisma } from "../lib/prisma.js";

const leadWhere = (businessId: string, assignedToId?: string) => ({
  businessId,
  ...(assignedToId ? { assignedToId } : {}),
});

export async function getLeadAnalytics(businessId: string, assignedToId?: string) {
  const where = leadWhere(businessId, assignedToId);
  const [totalLeads, statusGroups, priorityGroups, convertedLeads, averageScore, locationGroups, sourceGroups] =
    await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.groupBy({ by: ["leadStatus"], where, _count: { _all: true } }),
      prisma.lead.groupBy({ by: ["leadPriority"], where, _count: { _all: true } }),
      prisma.lead.count({ where: { ...where, leadStatus: "converted" } }),
      prisma.lead.aggregate({ where, _avg: { leadScore: true } }),
      prisma.lead.groupBy({
        by: ["location"],
        where: { ...where, location: { not: null } },
        _count: { location: true },
        orderBy: { location: "asc" },
      }),
      prisma.lead.groupBy({ by: ["leadSource"], where, _count: { _all: true } }),
    ]);

  const conversionRate = totalLeads === 0 ? 0 : Number(((convertedLeads / totalLeads) * 100).toFixed(2));
  return {
    totalLeads,
    statusBreakdown: Object.fromEntries(statusGroups.map((item) => [item.leadStatus, item._count._all])),
    priorityBreakdown: Object.fromEntries(priorityGroups.map((item) => [item.leadPriority, item._count._all])),
    convertedLeads,
    conversionRate,
    averageLeadScore: Number((averageScore._avg.leadScore ?? 0).toFixed(2)),
    locationBreakdown: locationGroups.map((item) => ({ location: item.location, count: item._count.location ?? 0 })),
    sourceBreakdown: Object.fromEntries(sourceGroups.map((item) => [item.leadSource, item._count._all])),
    conversionFunnel: ["new", "interested", "qualified", "contacted", "converted"].map((stage) => {
      const count = statusGroups.find((item) => item.leadStatus === stage)?._count._all ?? 0;
      return { stage, count, percentage: totalLeads === 0 ? 0 : Number(((count / totalLeads) * 100).toFixed(2)) };
    }),
  };
}

export async function getLeadTrends(businessId: string, days = 30, assignedToId?: string) {
  const assignee = assignedToId ?? "";
  const [dailyTrends, monthlyTrends] = await Promise.all([
    prisma.$queryRaw<Array<{ date: Date; count: number }>>`
      SELECT DATE_TRUNC('day', "createdAt") AS date, COUNT(*)::int AS count
      FROM "Lead"
      WHERE "businessId" = ${businessId}
        AND (${assignee} = '' OR "assignedToId" = ${assignee})
        AND "createdAt" >= NOW() - (${days} * INTERVAL '1 day')
      GROUP BY DATE_TRUNC('day', "createdAt") ORDER BY date ASC
    `,
    prisma.$queryRaw<Array<{ date: Date; count: number }>>`
      SELECT DATE_TRUNC('month', "createdAt") AS date, COUNT(*)::int AS count
      FROM "Lead"
      WHERE "businessId" = ${businessId}
        AND (${assignee} = '' OR "assignedToId" = ${assignee})
        AND "createdAt" >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', "createdAt") ORDER BY date ASC
    `,
  ]);
  return { dailyTrends, monthlyTrends };
}

export async function getHistoricalConversionAnalytics(businessId: string, days = 30, assignedToId?: string) {
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const lead = leadWhere(businessId, assignedToId);
  const [statusTransitions, convertedActivities, dailyConversions] = await Promise.all([
    prisma.leadActivity.groupBy({
      by: ["newStatus"],
      where: { changedAt: { gte: startDate }, lead: { is: lead } },
      _count: { _all: true },
    }),
    prisma.leadActivity.findMany({
      where: { newStatus: "converted", changedAt: { gte: startDate }, lead: { is: lead } },
      select: { leadId: true },
      distinct: ["leadId"],
    }),
    prisma.$queryRaw<Array<{ date: Date; count: number }>>`
      SELECT DATE_TRUNC('day', a."changedAt") AS date, COUNT(DISTINCT a."leadId")::int AS count
      FROM "LeadActivity" a
      INNER JOIN "Lead" l ON l.id = a."leadId"
      WHERE l."businessId" = ${businessId}
        AND (${assignedToId ?? ""} = '' OR l."assignedToId" = ${assignedToId ?? ""})
        AND a."newStatus" = 'converted' AND a."changedAt" >= ${startDate}
      GROUP BY DATE_TRUNC('day', a."changedAt") ORDER BY date ASC
    `,
  ]);
  return {
    periodDays: days,
    statusTransitions: Object.fromEntries(statusTransitions.map((item) => [item.newStatus, item._count._all])),
    convertedLeads: convertedActivities.length,
    dailyConversions,
  };
}

export async function getConversionPerformance(businessId: string, days = 30, assignedToId?: string) {
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const assignee = assignedToId ?? "";
  const [sourcePerformance, locationPerformance] = await Promise.all([
    prisma.$queryRaw<Array<{ source: string; totalLeads: number; convertedLeads: number }>>`
      SELECT l."leadSource" AS source, COUNT(DISTINCT l.id)::int AS "totalLeads",
        COUNT(DISTINCT CASE WHEN a.id IS NOT NULL THEN l.id END)::int AS "convertedLeads"
      FROM "Lead" l
      LEFT JOIN "LeadActivity" a ON a."leadId" = l.id AND a."newStatus" = 'converted' AND a."changedAt" >= ${startDate}
      WHERE l."businessId" = ${businessId} AND (${assignee} = '' OR l."assignedToId" = ${assignee})
      GROUP BY l."leadSource" ORDER BY source ASC
    `,
    prisma.$queryRaw<Array<{ location: string; totalLeads: number; convertedLeads: number }>>`
      SELECT l.location, COUNT(DISTINCT l.id)::int AS "totalLeads",
        COUNT(DISTINCT CASE WHEN a.id IS NOT NULL THEN l.id END)::int AS "convertedLeads"
      FROM "Lead" l
      LEFT JOIN "LeadActivity" a ON a."leadId" = l.id AND a."newStatus" = 'converted' AND a."changedAt" >= ${startDate}
      WHERE l."businessId" = ${businessId} AND l.location IS NOT NULL
        AND (${assignee} = '' OR l."assignedToId" = ${assignee})
      GROUP BY l.location ORDER BY l.location ASC
    `,
  ]);
  const withRate = <T extends { totalLeads: number; convertedLeads: number }>(item: T) => ({
    ...item,
    conversionRate: item.totalLeads === 0 ? 0 : Number(((item.convertedLeads / item.totalLeads) * 100).toFixed(2)),
  });
  return { periodDays: days, sourcePerformance: sourcePerformance.map(withRate), locationPerformance: locationPerformance.map(withRate) };
}

export async function getCohortConversionAnalytics(businessId: string, days = 30, assignedToId?: string) {
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const results = await prisma.$queryRaw<Array<{ source: string; totalLeads: number; convertedLeads: number }>>`
    SELECT l."leadSource" AS source, COUNT(DISTINCT l.id)::int AS "totalLeads",
      COUNT(DISTINCT CASE WHEN a.id IS NOT NULL THEN l.id END)::int AS "convertedLeads"
    FROM "Lead" l
    LEFT JOIN "LeadActivity" a ON a."leadId" = l.id AND a."newStatus" = 'converted'
      AND a."changedAt" >= l."createdAt" AND a."changedAt" <= NOW()
    WHERE l."businessId" = ${businessId}
      AND (${assignedToId ?? ""} = '' OR l."assignedToId" = ${assignedToId ?? ""})
      AND l."createdAt" >= ${startDate}
    GROUP BY l."leadSource" ORDER BY source ASC
  `;
  const totalLeads = results.reduce((sum, item) => sum + item.totalLeads, 0);
  const convertedLeads = results.reduce((sum, item) => sum + item.convertedLeads, 0);
  return {
    periodDays: days, totalLeads, convertedLeads,
    conversionRate: totalLeads === 0 ? 0 : Number(((convertedLeads / totalLeads) * 100).toFixed(2)),
    sourceBreakdown: results.map((item) => ({
      ...item,
      conversionRate: item.totalLeads === 0 ? 0 : Number(((item.convertedLeads / item.totalLeads) * 100).toFixed(2)),
    })),
  };
}

export async function getDashboardSummary(businessId: string, assignedToId?: string) {
  const where = leadWhere(businessId, assignedToId);
  const [totalLeads, newLeads, interestedLeads, qualifiedLeads, contactedLeads, convertedLeads, lostLeads] =
    await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.count({ where: { ...where, leadStatus: "new" } }),
      prisma.lead.count({ where: { ...where, leadStatus: "interested" } }),
      prisma.lead.count({ where: { ...where, leadStatus: "qualified" } }),
      prisma.lead.count({ where: { ...where, leadStatus: "contacted" } }),
      prisma.lead.count({ where: { ...where, leadStatus: "converted" } }),
      prisma.lead.count({ where: { ...where, leadStatus: "lost" } }),
    ]);
  return {
    totalLeads, newLeads, interestedLeads, qualifiedLeads, contactedLeads, convertedLeads, lostLeads,
    conversionRate: totalLeads === 0 ? 0 : Number(((convertedLeads / totalLeads) * 100).toFixed(2)),
  };
}
