import "dotenv/config";
import app from "./app.js";
import leadRoutes from "./routes/lead.routes.js";

app.use("/api/leads", leadRoutes);

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});