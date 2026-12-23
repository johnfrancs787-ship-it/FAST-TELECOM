
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import { db } from "./config/db";
import { initializeDatabase } from "./config/initDatabase";

import adminRoutes from "./routes/admin";
import authRoutes from "./routes/auth";
import accountRoutes from "./routes/account";
import campaignsRoutes from "./routes/campaigns";
import p1Routes from "./routes/p1";
import didRoutes from "./routes/did";
import clientNumbersRoutes from "./routes/clientNumbers";
import sipCliRoutes from "./routes/sipCli";

const app = express();

const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.ADMIN_URL
]
  .map((value) => {
    if (!value) return null;

    try {
      return new URL(value.trim()).origin;
    } catch {
      return null;
    }
  })
  .filter((origin): origin is string => Boolean(origin));

app.use(helmet());

app.use((req, res, next) => {
  if (req.path === "/api/auth/telegram") {
    const origin = req.get("origin") || "(none)";

    res.on("finish", () => {
      console.info(
        `[auth-diagnostic] ${req.method} ${req.path} origin=${origin} status=${res.statusCode} allow-origin=${res.getHeader("Access-Control-Allow-Origin") || "(none)"}`
      );
    });
  }

  next();
});

app.use(cors({
  origin: allowedOrigins,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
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

app.get("/health", async (_req, res) => {
  try {
    await db.query("SELECT 1");

    res.json({
      status: "online",
      database: "connected",
      platform: "FST-CALL"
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
app.use("/api/campaigns", campaignsRoutes);
app.use("/api/p1", p1Routes);
app.use("/api/did", didRoutes);
app.use("/api/account", clientNumbersRoutes);
app.use("/api/account/sip-cli", sipCliRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: "Route not found"
  });
});

async function startServer(): Promise<void> {
  try {
    // Vérifie PostgreSQL et initialise le schéma
    // avant d'accepter les requêtes.
    await db.query("SELECT 1");
    await initializeDatabase();

    const port = Number(process.env.PORT || 10000);

    app.listen(port, "0.0.0.0", () => {
      console.log(`FST-CALL API running on port ${port}`);
    });
  } catch (error) {
    console.error(
      "FST-CALL API startup failed:",
      error
    );

    process.exitCode = 1;
    await db.end();
  }
}

void startServer();
