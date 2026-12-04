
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


export async function getHistoricalConversionAnalytics(days: number = 30) {
  const startDate = new Date(
    Date.now() - days * 24 * 60 * 60 * 1000
  );

  const [statusTransitions, convertedActivities, dailyConversions] =
    await Promise.all([
      // Count all status transitions during the selected period
      prisma.leadActivity.groupBy({
        by: ["newStatus"],
        where: {
          changedAt: {
            gte: startDate,
          },
        },
        _count: {
          _all: true,
        },
      }),

      // Find unique leads that entered converted status
      prisma.leadActivity.findMany({
        where: {
          newStatus: "converted",
          changedAt: {
            gte: startDate,
          },
        },
        select: {
          leadId: true,
        },
        distinct: ["leadId"],
      }),

      // Count conversions by day
      prisma.$queryRaw<Array<{ date: Date; count: number }>>`
        SELECT
          DATE_TRUNC('day', "changedAt") AS date,
          COUNT(DISTINCT "leadId")::int AS count
        FROM "LeadActivity"
        WHERE "newStatus" = 'converted'
          AND "changedAt" >= ${startDate}
        GROUP BY DATE_TRUNC('day', "changedAt")
        ORDER BY date ASC
      `,
    ]);

  return {
    periodDays: days,

    statusTransitions: Object.fromEntries(
      statusTransitions.map((item) => [
        item.newStatus,
        item._count._all,
      ])
    ),

    convertedLeads: convertedActivities.length,

    dailyConversions,
  };
}


export async function getConversionPerformance(days: number = 30) {
  const startDate = new Date(
    Date.now() - days * 24 * 60 * 60 * 1000
  );

  const [sourcePerformance, locationPerformance] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        source: string;
        totalLeads: number;
        convertedLeads: number;
      }>
    >`
      SELECT
        l."leadSource" AS source,
        COUNT(DISTINCT l.id)::int AS "totalLeads",
        COUNT(DISTINCT CASE
          WHEN a.id IS NOT NULL THEN l.id
        END)::int AS "convertedLeads"
      FROM "Lead" l
      LEFT JOIN "LeadActivity" a
        ON a."leadId" = l.id
        AND a."newStatus" = 'converted'
        AND a."changedAt" >= ${startDate}
      GROUP BY l."leadSource"
      ORDER BY source ASC
    `,

    prisma.$queryRaw<
      Array<{
        location: string;
        totalLeads: number;
        convertedLeads: number;
      }>
    >`
      SELECT
        l.location,
        COUNT(DISTINCT l.id)::int AS "totalLeads",
        COUNT(DISTINCT CASE
          WHEN a.id IS NOT NULL THEN l.id
        END)::int AS "convertedLeads"
      FROM "Lead" l
      LEFT JOIN "LeadActivity" a
        ON a."leadId" = l.id
        AND a."newStatus" = 'converted'
        AND a."changedAt" >= ${startDate}
      WHERE l.location IS NOT NULL
      GROUP BY l.location
      ORDER BY l.location ASC
    `,
  ]);

  return {
    periodDays: days,

    sourcePerformance: sourcePerformance.map((item) => ({
      ...item,
      conversionRate:
        item.totalLeads === 0
          ? 0
          : Number(
              ((item.convertedLeads / item.totalLeads) * 100).toFixed(2)
            ),
    })),

    locationPerformance: locationPerformance.map((item) => ({
      ...item,
      conversionRate:
        item.totalLeads === 0
          ? 0
          : Number(
              ((item.convertedLeads / item.totalLeads) * 100).toFixed(2)
            ),
    })),
  };
}


export async function getCohortConversionAnalytics(days: number = 30) {
  const startDate = new Date(
    Date.now() - days * 24 * 60 * 60 * 1000
  );

  const results = await prisma.$queryRaw<
    Array<{
      source: string;
      totalLeads: number;
      convertedLeads: number;
    }>
  >`
    SELECT
      l."leadSource" AS source,
      COUNT(DISTINCT l.id)::int AS "totalLeads",
      COUNT(DISTINCT CASE
        WHEN a.id IS NOT NULL THEN l.id
      END)::int AS "convertedLeads"
    FROM "Lead" l
    LEFT JOIN "LeadActivity" a
      ON a."leadId" = l.id
      AND a."newStatus" = 'converted'
      AND a."changedAt" >= l."createdAt"
      AND a."changedAt" <= NOW()
    WHERE l."createdAt" >= ${startDate}
    GROUP BY l."leadSource"
    ORDER BY source ASC
  `;

  const totalLeads = results.reduce(
    (sum, item) => sum + item.totalLeads,
    0
  );

  const convertedLeads = results.reduce(
    (sum, item) => sum + item.convertedLeads,
    0
  );

  return {
    periodDays: days,
    totalLeads,
    convertedLeads,
    conversionRate:
      totalLeads === 0
        ? 0
        : Number(((convertedLeads / totalLeads) * 100).toFixed(2)),

    sourceBreakdown: results.map((item) => ({
      ...item,
      conversionRate:
        item.totalLeads === 0
          ? 0
          : Number(
              ((item.convertedLeads / item.totalLeads) * 100).toFixed(2)
            ),
    })),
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
    totalLeads === 0
      ? 0
      : Number(((convertedLeads / totalLeads) * 100).toFixed(2));

  return {
    totalLeads,
    newLeads,
    interestedLeads,
    qualifiedLeads,
    contactedLeads,
    convertedLeads,
    lostLeads,
    conversionRate,
  };
}
