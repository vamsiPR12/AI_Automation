import express from "express";
import agentRoutes from "./routes/agent.routes.js";

const app = express();

app.use(express.json());

app.use("/api/agent", agentRoutes);

app.get("/health", (_req, res) => {
  res.json({ status: "OK" });
});

export default app;