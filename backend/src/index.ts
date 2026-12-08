import "dotenv/config";
import app from "./app.js";
import leadRoutes from "./routes/lead.routes.js";
import knowledgeRoutes from "./routes/knowledge.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";

app.use("/api/leads", leadRoutes);
app.use("/api/knowledge", knowledgeRoutes);
app.use("/api/inventory", inventoryRoutes);


const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});