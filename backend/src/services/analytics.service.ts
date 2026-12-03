
import { prisma } from "../lib/prisma.js";

export async function getLeadAnalytics() {
  const [
    totalLeads,
    statusGroups,
    priorityGroups,
    convertedLeads,
    averageScore,
    locationGroups,
    sourceGroups,
  ] = await Promise.all([
    // Total number of leads
    prisma.lead.count(),

    // Group leads by status
    prisma.lead.groupBy({
      by: ["leadStatus"],
      _count: {
        _all: true,
      },
    }),

    // Group leads by priority
    prisma.lead.groupBy({
      by: ["leadPriority"],
      _count: {
        _all: true,
      },
    }),

    // Count converted leads
    prisma.lead.count({
      where: {
        leadStatus: "converted",
      },
    }),

    // Calculate average lead score
    prisma.lead.aggregate({
      _avg: {
        leadScore: true,
      },
    }),

    // Group leads by location
    prisma.lead.groupBy({
  by: ["location"],
  where: {
    location: {
      not: null,
    },
  },
  _count: {
    location: true,
  },
  orderBy: {
    location: "asc",
  },
}),
// Group leads by source
prisma.lead.groupBy({
  by: ["leadSource"],
  _count: {
    _all: true,
  },
}),
  ]);

  const conversionRate =
    totalLeads === 0
      ? 0
      : Number(((convertedLeads / totalLeads) * 100).toFixed(2));

  return {
    totalLeads,

    statusBreakdown: Object.fromEntries(
      statusGroups.map((item) => [
        item.leadStatus,
        item._count._all,
      ])
    ),

    priorityBreakdown: Object.fromEntries(
      priorityGroups.map((item) => [
        item.leadPriority,
        item._count._all,
      ])
    ),

    convertedLeads,
    conversionRate,

    averageLeadScore: Number(
      (averageScore._avg.leadScore ?? 0).toFixed(2)
    ),

    locationBreakdown: locationGroups.map((item) => ({
  location: item.location,
  count: item._count.location ?? 0,
})),

sourceBreakdown: Object.fromEntries(
  sourceGroups.map((item) => [
    item.leadSource,
    item._count._all,
  ])
),

conversionFunnel: ["new", "interested", "qualified", "contacted", "converted"].map(
  (stage) => {
    const count =
      statusGroups.find((item) => item.leadStatus === stage)?._count._all ?? 0;

    return {
      stage,
      count,
      percentage: totalLeads === 0
        ? 0
        : Number(((count / totalLeads) * 100).toFixed(2)),
    };
  }
),

  };
}

export async function getLeadTrends(days: number = 30) {
  const [dailyTrends, monthlyTrends] = await Promise.all([
    // Daily lead creation for the requested number of days
    prisma.$queryRaw<Array<{ date: Date; count: number }>>`
      SELECT
        DATE_TRUNC('day', "createdAt") AS date,
        COUNT(*)::int AS count
      FROM "Lead"
      WHERE "createdAt" >= NOW() - (${days} * INTERVAL '1 day')
      GROUP BY DATE_TRUNC('day', "createdAt")
      ORDER BY date ASC
    `,

    // Monthly lead creation for the last 12 months
    prisma.$queryRaw<Array<{ date: Date; count: number }>>`
      SELECT
        DATE_TRUNC('month', "createdAt") AS date,
        COUNT(*)::int AS count
      FROM "Lead"
      WHERE "createdAt" >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', "createdAt")
      ORDER BY date ASC
    `,
  ]);

  return {
    dailyTrends,
    monthlyTrends,
  };
}
