
import { Router } from "express";
import type { Request, Response } from "express";


import {
  createKnowledgeDocument,
  getKnowledgeDocuments,
  getKnowledgeDocumentById,
  updateKnowledgeDocument,
  deleteKnowledgeDocument,
} from "../services/knowledge.service.js";

const router = Router();

// Create a knowledge document
router.post("/", async (req: Request, res: Response) => {
  try {
    const { businessId, title, content, category } = req.body;

    if (
      !businessId?.trim() ||
      !title?.trim() ||
      !content?.trim() ||
      !category?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "businessId, title, content and category are required",
      });
    }

    const document = await createKnowledgeDocument({
      businessId,
      title,
      content,
      category,
    });

    return res.status(201).json({
      success: true,
      message: "Knowledge document created successfully",
      data: document,
    });
  } catch (error) {
    console.error("Create knowledge document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create knowledge document",
    });
  }
});

// Get all knowledge documents for a business
router.get("/business/:businessId", async (req: Request, res: Response) => {
  try {
    const businessId = req.params.businessId;

if (typeof businessId !== "string" || !businessId.trim()) {
  return res.status(400).json({
    success: false,
    message: "Valid business ID is required",
  });
}

    const documents = await getKnowledgeDocuments(businessId);

    return res.status(200).json({
      success: true,
      total: documents.length,
      data: documents,
    });
  } catch (error) {
    console.error("Get knowledge documents error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve knowledge documents",
    });
  }
});

// Get one document
router.get("/:documentId", async (req: Request, res: Response) => {
  try {
   const documentId = req.params.documentId;

if (typeof documentId !== "string" || !documentId.trim()) {
  return res.status(400).json({
    success: false,
    message: "Valid document ID is required",
  });
}
    const businessId = req.query.businessId;

    if (typeof businessId !== "string" || !businessId.trim()) {
      return res.status(400).json({
        success: false,
        message: "businessId is required as a query parameter",
      });
    }

    const document = await getKnowledgeDocumentById(
      businessId,
      documentId
    );

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Knowledge document not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: document,
    });
  } catch (error) {
    console.error("Get knowledge document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve knowledge document",
    });
  }
});

// Update a document
router.patch("/:documentId", async (req: Request, res: Response) => {
  try {
   const documentId = req.params.documentId;

if (typeof documentId !== "string" || !documentId.trim()) {
  return res.status(400).json({
    success: false,
    message: "Valid document ID is required",
  });
}
    const { businessId, title, content, category, isActive } = req.body;

    if (!businessId?.trim()) {
      return res.status(400).json({
        success: false,
        message: "businessId is required",
      });
    }

    const document = await updateKnowledgeDocument(
      businessId,
      documentId,
      { title, content, category, isActive }
    );

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Knowledge document not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Knowledge document updated successfully",
      data: document,
    });
  } catch (error) {
    console.error("Update knowledge document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update knowledge document",
    });
  }
});

// Delete a document
router.delete("/:documentId", async (req: Request, res: Response) => {
  try {
    const documentId = req.params.documentId;

if (typeof documentId !== "string" || !documentId.trim()) {
  return res.status(400).json({
    success: false,
    message: "Valid document ID is required",
  });
}
    const businessId = req.query.businessId;

    if (typeof businessId !== "string" || !businessId.trim()) {
      return res.status(400).json({
        success: false,
        message: "businessId is required as a query parameter",
      });
    }

    const deleted = await deleteKnowledgeDocument(
      businessId,
      documentId
    );

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Knowledge document not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Knowledge document deleted successfully",
    });
  } catch (error) {
    console.error("Delete knowledge document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete knowledge document",
    });
  }
});

export default router;
