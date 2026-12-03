import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import User from "../model/User.model.js"; 

// Fix: Force dotenv to look in the parent folder
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

// Support either MONGODB_URI or MONGO_URI
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL?.trim();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;
const ADMIN_MATRIC = process.env.SEED_ADMIN_MATRIC?.trim();

if (!MONGO_URI) {
  console.error("❌ MONGODB_URI (or MONGO_URI) is not set in .env");
  process.exit(1);
}

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_MATRIC) {
  console.error(
    "❌ SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, and SEED_ADMIN_MATRIC must be set in .env"
  );
  process.exit(1);
}

async function seedAdmin() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 8000 });
    console.log("✅ Connected to MongoDB");

    const normalizedEmail = ADMIN_EMAIL.toLowerCase();
    const normalizedMatric = ADMIN_MATRIC.toUpperCase();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { matricNumber: normalizedMatric }],
    });
    if (existing) {
      if (!existing.isVerified) {
        existing.isVerified = true;
        await existing.save();
        console.log(`✅ Verified existing account: ${existing.email || existing.matricNumber}`);
      }
      console.log(`ℹ️  Admin already exists: ${existing.email || existing.matricNumber}`);
      console.log(`   Role: ${existing.role}`);
      await mongoose.disconnect();
      process.exit(0);
    }

    await User.create({
      fullname: "CampusOAU Admin",
      matricNumber: normalizedMatric,
      email: normalizedEmail,
      password: ADMIN_PASSWORD,
      role: "admin",
      isVerified: true,
    });

    console.log("\n═══════════════════════════════════════════════");
    console.log("🎉 ADMIN ACCOUNT CREATED");
    console.log("═══════════════════════════════════════════════");
    console.log(`   Email:    ${ADMIN_EMAIL}`);
    console.log(`   Password: ${ADMIN_PASSWORD}`);
    console.log("═══════════════════════════════════════════════\n");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("❌ Seed failed:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

seedAdmin();