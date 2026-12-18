import { saveLead } from "../services/lead.service.js";
import "dotenv/config";
import { Router } from "express";
import type { Request, Response } from "express";
import { runAgent } from "../services/agent.service.js";
import {cleanupExpiredSessions,getConversation,
  saveConversation,
  deleteConversation,} from "../services/conversation.service.js";

const router = Router();

const allowedLeadSources = [
  "website",
  "phone",
  "whatsapp",
  "referral",
  "social_media",
  "unknown",
];


router.post("/chat", async (req: Request, res: Response) => {
  try {
    await cleanupExpiredSessions();

    const { message, sessionId, leadSource, businessId} = req.body ?? {};

// 1. Validate message
if (typeof message !== "string" || !message.trim()) {
  return res.status(400).json({
    success: false,
    error: "Message is required",
  });
}

// 2. Validate session ID
if (typeof sessionId !== "string" || !sessionId.trim()) {
  return res.status(400).json({
    success: false,
    error: "Session ID is required",
  });
}


if (typeof businessId !== "string" || !businessId.trim()) {
  return res.status(400).json({
    success: false,
    error: "Valid business ID is required",
  });
}

// 3. Validate lead source
if (
  leadSource !== undefined &&
  (typeof leadSource !== "string" ||
    !allowedLeadSources.includes(leadSource))
) {
  return res.status(400).json({
    success: false,
    error: `Lead source must be one of: ${allowedLeadSources.join(", ")}`,
  });
}
    // Retrieve existing conversation
    const existingSession = await getConversation(sessionId);
    const previousResponseId = existingSession?.responseId;

    // Execute AI agent

const { responseId, result } = await runAgent(
  message.trim(),
  previousResponseId,
  businessId
);

    // Save conversation memory
    await saveConversation(sessionId, responseId);


    let savedLead: Awaited<ReturnType<typeof saveLead>>;
    // Save or update lead in PostgreSQL
    try {
      savedLead = await saveLead({
  sessionId,
  businessId,
  customer_name: result.customer_name,
  customer_phone: result.customer_phone,
  budget_inr: result.budget_inr,
  location: result.location,
  property_type: result.property_type,
  lead_status: result.lead_status,
  lead_score: result.lead_score,
  lead_priority: result.lead_priority,
  lead_source: leadSource ?? "unknown",
  next_question: result.next_question,
});
    } catch (databaseError) {
      console.error("Lead persistence error:", databaseError);

      return res.status(500).json({
        success: false,
        error: "AI response generated, but lead could not be saved",
      });
    }

    return res.status(200).json({
      success: true,
      sessionId,
      reply: result.reply,
      lead: {
        customer_name: result.customer_name,
        customer_phone: result.customer_phone,
        budget_inr: result.budget_inr,
        location: result.location,
        property_type: result.property_type,
        lead_status: result.lead_status,
        lead_score: result.lead_score,
        lead_priority: result.lead_priority,
        lead_source: savedLead.leadSource,
        next_question: result.next_question,
      },
    });
  } catch (error) {
    console.error("AI agent error:", error);

    return res.status(502).json({
      success: false,
      error: "AI service temporarily unavailable",
    });
  }
});




router.delete(
  "/session/:sessionId",
  async (req: Request<{ sessionId: string }>, res: Response) => {
    try {
      const sessionId = req.params.sessionId;

      if (!sessionId.trim()) {
        return res.status(400).json({
          success: false,
          message: "Valid session ID is required",
        });
      }

      const sessionDeleted = await deleteConversation(sessionId);

      if (!sessionDeleted) {
        return res.status(404).json({
          success: false,
          message: "Session not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Conversation reset successfully",
        sessionId,
      });
    } catch (error) {
      console.error("Delete conversation error:", error);

      return res.status(500).json({
        success: false,
        error: "Unable to delete conversation",
      });
    }
  }
);



export default router;
