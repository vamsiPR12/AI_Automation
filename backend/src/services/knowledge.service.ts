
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
  return prisma.knowledgeDocument.create({
    data: {
      businessId: data.businessId,
      title: data.title,
      content: data.content,
      category: data.category,
    },
  });
}

export async function getKnowledgeDocuments(businessId: string) {
  return prisma.knowledgeDocument.findMany({
    where: {
      businessId,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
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
