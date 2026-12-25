import { prisma } from "../lib/prisma.js";


interface CreateKnowledgeDocumentInput {
  businessId: string;
  title: string;
  content: string;
  category: string;
}

interface UpdateKnowledgeDocumentInput {
  title?: string;
  content?: string;
  category?: string;
  isActive?: boolean;
}



export async function createKnowledgeDocument(
  data: CreateKnowledgeDocumentInput
) {
  const existingDocument = await prisma.knowledgeDocument.findUnique({
    where: {
      businessId_title_category: {
        businessId: data.businessId,
        title: data.title,
        category: data.category,
      },
    },
  });

  const document = await prisma.knowledgeDocument.upsert({
    where: {
      businessId_title_category: {
        businessId: data.businessId,
        title: data.title,
        category: data.category,
      },
    },
    create: {
      businessId: data.businessId,
      title: data.title,
      content: data.content,
      category: data.category,
    },
    update: {
      content: data.content,
      isActive: true,
    },
  });

  return {
    document,
    created: !existingDocument,
  };
}

export async function getKnowledgeDocuments(
  businessId: string,
  category?: string,
  page: number = 1,
  limit: number = 10,
  isActive?: boolean
) {
  const where = {
    businessId,
    ...(category ? { category } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
  };

  const [documents, total] = await Promise.all([
    prisma.knowledgeDocument.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        createdAt: "desc",
      },
    }),
    prisma.knowledgeDocument.count({ where }),
  ]);

  return {
    documents,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getActiveKnowledgeDocuments(
  businessId: string
) {
  return prisma.knowledgeDocument.findMany({
    where: {
      businessId,
      isActive: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getKnowledgeDocumentById(
  businessId: string,
  documentId: string
) {
  return prisma.knowledgeDocument.findFirst({
    where: {
      id: documentId,
      businessId,
    },
  });
}

export async function updateKnowledgeDocument(
  businessId: string,
  documentId: string,
  data: UpdateKnowledgeDocumentInput
) {
  const result = await prisma.knowledgeDocument.updateMany({
    where: {
      id: documentId,
      businessId,
    },
    data,
  });

  if (result.count === 0) {
    return null;
  }

  return getKnowledgeDocumentById(businessId, documentId);
}

export async function deleteKnowledgeDocument(
  businessId: string,
  documentId: string
) {
  const result = await prisma.knowledgeDocument.deleteMany({
    where: {
      id: documentId,
      businessId,
    },
  });

  return result.count > 0;
}



export async function searchKnowledgeDocuments(
  businessId: string,
  query: string
) {
  const stopWords = new Set([
    "tell", "me", "about", "the", "a", "an",
    "is", "are", "do", "you", "have", "what",
    "where", "how", "can", "could", "would",
    "please", "in", "on", "for", "of", "and",
    "to", "my", "your", "there", "any"
  ]);

  const keywords = [
    ...new Set(
      query
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .split(/\s+/)
        .filter((word) => word.length >= 3 && !stopWords.has(word))
    ),
  ];

  if (keywords.length === 0) {
    return [];
  }

  return prisma.knowledgeDocument.findMany({
    where: {
      businessId,
      isActive: true,
      OR: keywords.flatMap((keyword) => [
        {
          title: {
            contains: keyword,
            mode: "insensitive" as const,
          },
        },
        {
          content: {
            contains: keyword,
            mode: "insensitive" as const,
          },
        },
      ]),
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 5,
  });
}



export async function searchKnowledgeChunks(
  businessId: string,
  query: string
) {
  const stopWords = new Set([
    "tell", "me", "about", "the", "a", "an",
    "is", "are", "do", "you", "have", "what",
    "where", "how", "can", "could", "would",
    "please", "in", "on", "for", "of", "and",
    "to", "my", "your", "there", "any"
  ]);

  const keywords = [
    ...new Set(
      query
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .split(/\s+/)
        .filter(
          (word) => word.length >= 3 && !stopWords.has(word)
        )
    ),
  ];

  if (keywords.length === 0) {
    return [];
  }

  const chunks = await prisma.knowledgeChunk.findMany({
    where: {
      document: {
        is: {
          businessId,
          isActive: true,
        },
      },
      OR: keywords.map((keyword) => ({
        content: {
          contains: keyword,
          mode: "insensitive" as const,
        },
      })),
    },
    include: {
      document: {
        select: {
          id: true,
          title: true,
          category: true,
        },
      },
    },
    take: 100,
  });

  const rankedChunks = chunks.map((chunk) => {
    const content = chunk.content.toLowerCase();

    let matchedKeywords = 0;
    let totalOccurrences = 0;

    for (const keyword of keywords) {
      const occurrences = content.split(keyword).length - 1;

      if (occurrences > 0) {
        matchedKeywords++;
        totalOccurrences += occurrences;
      }
    }

    const coverage = matchedKeywords / keywords.length;

    const frequencyScore = Math.min(
      totalOccurrences / keywords.length,
      3
    );

    const score = coverage * 0.8 +
      (frequencyScore / 3) * 0.2;

    return {
      chunk,
      score,
      matchedKeywords,
    };
  });

  const MIN_RELEVANCE_SCORE = 0.4;

  return rankedChunks
    .filter((item) => item.score >= MIN_RELEVANCE_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((item) => item.chunk);
}


