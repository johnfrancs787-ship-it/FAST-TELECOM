import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import adminRoutes from "./routes/admin";

import { db } from "./config/db";
import authRoutes from "./routes/auth";
import accountRoutes from "./routes/account";

const app = express();

app.use(helmet());

app.use(cors({
  origin: [
    process.env.CLIENT_URL,
    process.env.ADMIN_URL
  ].filter((origin): origin is string => Boolean(origin)),
  methods: ["GET", "POST", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "100kb" }));

app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false
}));

app.use("/api/admin", adminRoutes);

app.get("/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({
      status: "online",
      database: "connected",
      platform: "Communication Platform"
    });
  } catch {
    res.status(503).json({
      status: "error",
      database: "disconnected"
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/account", accountRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

const port = Number(process.env.PORT || 10000);

app.listen(port, "0.0.0.0", () => {
  console.log(`API running on port ${port}`);
});
