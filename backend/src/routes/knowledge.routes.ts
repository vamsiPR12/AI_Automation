import { Router } from "express";
import type { Response } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth.middleware.js";
import { uploadKnowledgeFile } from "../middleware/upload.middleware.js";
import { extractTextFromFile } from "../services/document-extraction.service.js";
import { saveDocumentChunks } from "../services/document-chunking.service.js";
import {
  createKnowledgeDocument,
  getKnowledgeDocuments,
  getKnowledgeDocumentById,
  updateKnowledgeDocument,
  deleteKnowledgeDocument,
  searchKnowledgeDocuments,
} from "../services/knowledge.service.js";

const router = Router();
router.use(authenticateToken);

const companyId = (req: AuthenticatedRequest) => req.user!.businessId;
const canManageKnowledge = (req: AuthenticatedRequest) =>
  ["business_owner", "administrator", "manager"].includes(req.user!.role);
const requireKnowledgeManager = (req: AuthenticatedRequest, res: Response) => {
  if (!canManageKnowledge(req)) {
    res.status(403).json({ success: false, message: "You do not have permission to manage company knowledge documents" });
    return false;
  }
  return true;
};

// Upload PDF or TXT knowledge document.
router.post("/upload", uploadKnowledgeFile.single("file"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!requireKnowledgeManager(req, res)) return;
    const category = req.body?.category;
    const file = req.file;

    if (typeof category !== "string" || !category.trim()) {
      return res.status(400).json({ success: false, message: "category is required" });
    }
    if (!file) {
      return res.status(400).json({ success: false, message: "Please upload a PDF or TXT file" });
    }

    const extractedText = await extractTextFromFile(file);
    const result = await createKnowledgeDocument({
      businessId: companyId(req),
      title: file.originalname,
      content: extractedText,
      category: category.trim(),
    });
    const chunkCount = await saveDocumentChunks(result.document.id, extractedText);

    return res.status(result.created ? 201 : 200).json({
      success: true,
      message: "Document uploaded and processed successfully",
      data: {
        id: result.document.id,
        title: result.document.title,
        category: result.document.category,
        extractedCharacters: extractedText.length,
        isActive: result.document.isActive,
        chunksCreated: chunkCount,
      },
    });
  } catch (error) {
    console.error("Document upload error:", error);
    return res.status(500).json({ success: false, message: "Unable to process uploaded document" });
  }
});

// Create a knowledge document.
router.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!requireKnowledgeManager(req, res)) return;
    const { title, content, category } = req.body ?? {};
    if (
      typeof title !== "string" || !title.trim() ||
      typeof content !== "string" || !content.trim() ||
      typeof category !== "string" || !category.trim()
    ) {
      return res.status(400).json({ success: false, message: "title, content and category are required" });
    }

    const result = await createKnowledgeDocument({
      businessId: companyId(req),
      title: title.trim(),
      content,
      category: category.trim(),
    });
    return res.status(result.created ? 201 : 200).json({
      success: true,
      message: result.created ? "Knowledge document created successfully" : "Knowledge document updated successfully",
      data: result.document,
    });
  } catch (error) {
    console.error("Create knowledge document error:", error);
    return res.status(500).json({ success: false, message: "Unable to create knowledge document" });
  }
});

// List documents for the authenticated company.
router.get("/business/:businessId", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.params.businessId !== companyId(req)) {
      return res.status(404).json({ success: false, message: "Knowledge documents not found" });
    }
    const category = req.query.category;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);
    const isActiveParam = req.query.isActive;

    if (isActiveParam !== undefined && isActiveParam !== "true" && isActiveParam !== "false") {
      return res.status(400).json({ success: false, message: "isActive must be true or false" });
    }
    if (category !== undefined && typeof category !== "string") {
      return res.status(400).json({ success: false, message: "Invalid category" });
    }
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "Page must be positive and limit must be between 1 and 100" });
    }

    const result = await getKnowledgeDocuments(
      companyId(req),
      typeof category === "string" ? category : undefined,
      page,
      limit,
      isActiveParam === undefined ? undefined : isActiveParam === "true"
    );
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("Get knowledge documents error:", error);
    return res.status(500).json({ success: false, message: "Unable to retrieve knowledge documents" });
  }
});

// Search documents within the authenticated company.
router.get("/search/:businessId", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.params.businessId !== companyId(req)) {
      return res.status(404).json({ success: false, message: "Knowledge documents not found" });
    }
    const query = req.query.q;
    if (typeof query !== "string" || query.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Search query must contain at least 2 characters" });
    }
    const documents = await searchKnowledgeDocuments(companyId(req), query.trim());
    return res.status(200).json({ success: true, total: documents.length, data: documents });
  } catch (error) {
    console.error("Knowledge search error:", error);
    return res.status(500).json({ success: false, message: "Failed to search knowledge documents" });
  }
});

// Get one document.
router.get("/:documentId", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const documentId = req.params.documentId;
    if (typeof documentId !== "string" || !documentId.trim()) {
      return res.status(400).json({ success: false, message: "Valid document ID is required" });
    }
    const document = await getKnowledgeDocumentById(companyId(req), documentId);
    if (!document) return res.status(404).json({ success: false, message: "Knowledge document not found" });
    return res.status(200).json({ success: true, data: document });
  } catch (error) {
    console.error("Get knowledge document error:", error);
    return res.status(500).json({ success: false, message: "Unable to retrieve knowledge document" });
  }
});

// Update a document.
router.patch("/:documentId", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!requireKnowledgeManager(req, res)) return;
    const documentId = req.params.documentId;
    if (typeof documentId !== "string" || !documentId.trim()) {
      return res.status(400).json({ success: false, message: "Valid document ID is required" });
    }
    const { title, content, category, isActive } = req.body ?? {};
    const document = await updateKnowledgeDocument(companyId(req), documentId, { title, content, category, isActive });
    if (!document) return res.status(404).json({ success: false, message: "Knowledge document not found" });
    return res.status(200).json({ success: true, message: "Knowledge document updated successfully", data: document });
  } catch (error) {
    console.error("Update knowledge document error:", error);
    return res.status(500).json({ success: false, message: "Unable to update knowledge document" });
  }
});

// Delete a document.
router.delete("/:documentId", async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!requireKnowledgeManager(req, res)) return;
    const documentId = req.params.documentId;
    if (typeof documentId !== "string" || !documentId.trim()) {
      return res.status(400).json({ success: false, message: "Valid document ID is required" });
    }
    const deleted = await deleteKnowledgeDocument(companyId(req), documentId);
    if (!deleted) return res.status(404).json({ success: false, message: "Knowledge document not found" });
    return res.status(200).json({ success: true, message: "Knowledge document deleted successfully" });
  } catch (error) {
    console.error("Delete knowledge document error:", error);
    return res.status(500).json({ success: false, message: "Unable to delete knowledge document" });
  }
});

export default router;
