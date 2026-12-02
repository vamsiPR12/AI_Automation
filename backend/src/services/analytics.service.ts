
import { prisma } from "../lib/prisma.js";

export async function getLeadAnalytics() {
  const [
    totalLeads,
    statusGroups,
    priorityGroups,
    convertedLeads,
    averageScore,
    locationGroups,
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
  };
}
