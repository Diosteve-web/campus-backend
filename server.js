import "dotenv/config";
import http from "http";
import mongoose from "mongoose";
import "./config/firebase.js";
import { getFirebaseProjectId } from "./config/firebase.js";
import { getAllowedOrigins } from "./config/cors.js";
import { isResendConfigured } from "./services/email.service.js";
import app from "./App.js";
import connectDB from "./config/db.js";

const PORT = Number(process.env.PORT) || 5001;
let server = null;
let isShuttingDown = false;

const logStartupBanner = () => {
  const nodeEnv = process.env.NODE_ENV || "development";
  const projectId = getFirebaseProjectId() || "not-connected";
  const resendConfigured = isResendConfigured() ? "yes" : "no";
  const allowedOrigins = getAllowedOrigins();

  console.log("========================================");
  console.log("🚀 CampusOAU API Started");
  console.log(`   NODE_ENV:       ${nodeEnv}`);
  console.log(`   PORT:           ${PORT}`);
  console.log(`   Firebase ID:    ${projectId}`);
  console.log(`   Resend key set: ${resendConfigured}`);
  console.log(
    `   CORS origins:   ${
      allowedOrigins.length
        ? allowedOrigins.join(", ")
        : "(none — all browser origins blocked)"
    }`
  );
  console.log("========================================");
};

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n🛑 ${signal} received. Starting graceful shutdown...`);

  const forceTimer = setTimeout(() => {
    console.error("⚠️ Graceful shutdown timed out after 10s. Exiting.");
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  const closeHttpServer = () =>
    new Promise((resolve, reject) => {
      if (!server || !server.listening) return resolve();
      server.close((err) => (err ? reject(err) : resolve()));
    });

  try {
    await closeHttpServer();
    console.log("✅ HTTP server closed.");

    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log("✅ MongoDB connection closed.");
    }

    clearTimeout(forceTimer);
    process.exit(0);
  } catch (error) {
    console.error("❌ Error during shutdown:", error.message);
    clearTimeout(forceTimer);
    process.exit(1);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

connectDB().then(() => {
  server = http.createServer(app);

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(
        `❌ Port ${PORT} is already in use. Stop the other server or change PORT in .env.`
      );
      process.exit(1);
    }
    throw error;
  });

  server.listen(PORT, () => {
    logStartupBanner();
  });
});
