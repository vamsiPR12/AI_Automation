
import express from "express";
import agentRoutes from "./routes/agent.routes.js";
import leadRoutes from "./routes/lead.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";

const app = express();

app.use(express.json());

// Agent API
app.use("/api/agent", agentRoutes);

// Analytics API - register before dynamic lead routes
app.use("/api/leads/analytics", analyticsRoutes);

// Lead management APIs
app.use("/api/leads", leadRoutes);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "OK" });
});

export default app;
