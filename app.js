import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { getApps, getApp } from "firebase-admin/app";
import { corsOptions } from "./config/cors.js";
import { errorHandler } from "./middleware/error.middleware.js";
import routes from "./routes/index.js";

const app = express();

// Trust Render's reverse proxy so express-rate-limit uses the real client IP
app.set("trust proxy", 1);

// ─── Security & Core Middleware ───────────────────────────────────────────────
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

// ─── Rate Limiting (Auth & Email Endpoints) ──────────────────────────────────
const authEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per IP per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again after 15 minutes.",
  },
});

app.use("/api/auth", authEmailLimiter);

// ─── Health Check ─────────────────────────────────────────────────────────────
const healthCheck = (_req, res) => {
  try {
    const apps = getApps();
    const projectId = apps.length > 0 ? getApp().options?.projectId : null;
    if (!apps.length || !projectId) {
      return res.status(503).json({ status: "error", firebase: "disconnected" });
    }
    return res.status(200).json({ status: "ok", firebase: "connected" });
  } catch {
    return res.status(503).json({ status: "error", firebase: "disconnected" });
  }
};

app.get("/health", healthCheck);
app.get("/api/health", healthCheck);

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use("/api", routes);

// ─── 404 & Global Error Handler ───────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

app.use(errorHandler);

export default app;
