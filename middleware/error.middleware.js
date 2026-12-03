import { ApiError } from "../utils/ApiError.js";

export const errorHandler = (err, req, res, _next) => {
  let error = err;

  // Mongoose duplicate key
  if (error?.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0] || "field";
    error = new ApiError(409, `An account with this ${field} already exists.`);
  }

  // Mongoose invalid ObjectId
  if (error?.name === "CastError") {
    error = new ApiError(400, `Invalid ${error.path || "identifier"}.`);
  }

  // Mongoose validation error
  if (error?.name === "ValidationError") {
    const messages = Object.values(error.errors || {}).map((e) => e.message);
    error = new ApiError(400, messages[0] || "Validation failed.");
  }

  // Body size limit exceeded (express.json limit)
  if (error?.type === "entity.too.large" || error?.status === 413) {
    error = new ApiError(413, "Request payload is too large. Maximum size is 1mb.");
  }

  // JWT errors
  if (error?.name === "JsonWebTokenError") {
    error = new ApiError(401, "Invalid token. Please log in again.");
  }
  if (error?.name === "TokenExpiredError") {
    error = new ApiError(401, "Session expired. Please log in again.");
  }

  const statusCode = error?.statusCode || error?.status || 500;
  const isServerError = statusCode >= 500;
  const isProd = process.env.NODE_ENV === "production";

  console.error(
    `❌ [${req.method} ${req.originalUrl}] ${statusCode}:`,
    isProd && !isServerError ? error.message : err
  );

  const message =
    isProd && isServerError
      ? "Internal server error."
      : error?.message || "Something went wrong.";

  res.status(statusCode).json({
    success: false,
    message,
    ...(!isProd && err?.stack ? { stack: err.stack } : {}),
  });
};
