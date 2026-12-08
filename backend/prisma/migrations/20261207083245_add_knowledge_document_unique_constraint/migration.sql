/*
  Warnings:

  - A unique constraint covering the columns `[businessId,title,category]` on the table `KnowledgeDocument` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "KnowledgeDocument_businessId_title_category_key" ON "KnowledgeDocument"("businessId", "title", "category");
