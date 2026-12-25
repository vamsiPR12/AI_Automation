
import express from "express";
import cors from "cors";

import agentRoutes from "./routes/agent.routes.js";
import leadRoutes from "./routes/lead.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import followUpRoutes from "./routes/followup.routes.js";
import knowledgeRoutes from "./routes/knowledge.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import authRoutes from "./routes/auth.routes.js";
import employeeRoutes from "./routes/employee.routes.js";

const app = express();

// Allow requests from the frontend
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:8081",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

app.use("/api/auth", authRoutes);

// Employee management (Master Admin only)
app.use("/api/employees", employeeRoutes);

// AI Agent
app.use("/api/agent", agentRoutes);

// Analytics - register before dynamic lead routes
app.use("/api/leads/analytics", analyticsRoutes);

// Lead management
app.use("/api/leads", leadRoutes);

// Follow-ups
app.use("/api/followups", followUpRoutes);

// Knowledge base
app.use("/api/knowledge", knowledgeRoutes);

// Property inventory
app.use("/api/inventory", inventoryRoutes);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "OK" });
});

export default app;
