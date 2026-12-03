import { ApiError } from "../utils/ApiError.js";

const DEV_DEFAULT_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5001",
  "http://localhost:8081",
];

const normalizeOrigin = (value) => value.trim().replace(/\/+$/, "");

export const getAllowedOrigins = () => {
  const rawOrigins = process.env.CLIENT_ORIGIN || "";
  const configured = rawOrigins
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

  if (configured.length > 0) {
    return [...new Set(configured)];
  }

  return process.env.NODE_ENV === "production" ? [] : DEV_DEFAULT_ORIGINS;
};

export const getPrimaryClientOrigin = () => {
  if (process.env.DASHBOARD_URL) return normalizeOrigin(process.env.DASHBOARD_URL);
  if (process.env.CLIENT_URL) return normalizeOrigin(process.env.CLIENT_URL);
  const [firstOrigin] = getAllowedOrigins();
  return firstOrigin || "";
};

export const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (Render health checks, mobile apps, SSR fetches)
    if (!origin) {
      return callback(null, true);
    }

    const allowedOrigins = getAllowedOrigins();
    const normalized = normalizeOrigin(origin);

    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }

    return callback(new ApiError(403, `CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
