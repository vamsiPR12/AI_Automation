-- Add CRM fields required by the lead form.
ALTER TABLE "Lead"
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "configuration" TEXT,
  ADD COLUMN "purchasePurpose" TEXT,
  ADD COLUMN "buyingTimeline" TEXT,
  ADD COLUMN "assignedToId" TEXT;

-- A salesperson can be assigned to multiple leads.
ALTER TABLE "Lead"
  ADD CONSTRAINT "Lead_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Lead_businessId_idx" ON "Lead"("businessId");
CREATE INDEX "Lead_assignedToId_idx" ON "Lead"("assignedToId");

-- Keep notes separate from status-change history.
CREATE TABLE "LeadNote" (
  "id" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeadNote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LeadNote_leadId_idx" ON "LeadNote"("leadId");
CREATE INDEX "LeadNote_createdAt_idx" ON "LeadNote"("createdAt");

ALTER TABLE "LeadNote"
  ADD CONSTRAINT "LeadNote_leadId_fkey"
  FOREIGN KEY ("leadId") REFERENCES "Lead"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
