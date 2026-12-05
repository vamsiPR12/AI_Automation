
import { prisma } from "../lib/prisma.js";

export interface ConversationSession {
  responseId: string;
  lastActivityAt: number;
}

const SESSION_TIMEOUT = 30 * 60 * 1000;

// Get an existing conversation from PostgreSQL
export async function getConversation(
  sessionId: string
): Promise<ConversationSession | undefined> {
  const session = await prisma.conversationSession.findUnique({
    where: { sessionId },
  });

  if (!session) {
    return undefined;
  }

  const lastActivityAt = session.lastActivityAt.getTime();

  // Check session expiry
  if (Date.now() - lastActivityAt > SESSION_TIMEOUT) {
    await prisma.conversationSession.delete({
      where: { sessionId },
    });

    return undefined;
  }

  return {
    responseId: session.responseId,
    lastActivityAt,
  };
}

// Save or update conversation in PostgreSQL
export async function saveConversation(
  sessionId: string,
  responseId: string
): Promise<void> {
  await prisma.conversationSession.upsert({
    where: { sessionId },
    create: {
      sessionId,
      responseId,
      lastActivityAt: new Date(),
    },
    update: {
      responseId,
      lastActivityAt: new Date(),
    },
  });
}

// Delete a conversation
export async function deleteConversation(
  sessionId: string
): Promise<boolean> {
  const result = await prisma.conversationSession.deleteMany({
    where: { sessionId },
  });

  return result.count > 0;
}

// Remove expired conversations
export async function cleanupExpiredSessions(): Promise<number> {
  const result = await prisma.conversationSession.deleteMany({
    where: {
      lastActivityAt: {
        lt: new Date(Date.now() - SESSION_TIMEOUT),
      },
    },
  });

  return result.count;
}
