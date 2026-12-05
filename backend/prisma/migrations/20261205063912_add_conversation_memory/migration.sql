-- CreateTable
CREATE TABLE "ConversationSession" (
    "sessionId" TEXT NOT NULL,
    "responseId" TEXT NOT NULL,
    "lastActivityAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ConversationSession_pkey" PRIMARY KEY ("sessionId")
);

-- CreateIndex
CREATE INDEX "ConversationSession_lastActivityAt_idx" ON "ConversationSession"("lastActivityAt");
