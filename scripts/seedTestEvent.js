// scripts/seedTestEvent.js
import "dotenv/config";
import mongoose from "mongoose";
import Venue from "../model/Venue.model.js";
import Event from "../model/Event.model.js";
import User from "../model/User.model.js";

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

async function seedTestEvent() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected to MongoDB");

    // ─── 1. Find or create an ORGANIZER user ────────────────────────────────
    const ORGANIZER_EMAIL = "organizer@oauife.edu.ng";
    const ORGANIZER_MATRIC = "ORG0001";
    const ORGANIZER_PASSWORD = "Organizer123!";

    let organizer = await User.findOne({ email: ORGANIZER_EMAIL });

    if (!organizer) {
      // User.create triggers the pre-save hook → password auto-hashes
      organizer = await User.create({
        fullname: "Test Organizer",
        matricNumber: ORGANIZER_MATRIC,
        email: ORGANIZER_EMAIL,
        password: ORGANIZER_PASSWORD,   // plain — model hashes it
        role: "organizer",
        organizerProfile: {
          organizationName: "OAU Tech Club",
          description: "Student tech community",
          socialHandle: "@oautechclub",
          becameOrganizerAt: new Date(),
        },
      });
      console.log(`👤 Organizer CREATED: ${organizer.fullname}`);
      console.log(`   Email:    ${ORGANIZER_EMAIL}`);
      console.log(`   Password: ${ORGANIZER_PASSWORD}`);
    } else {
      console.log(`👤 Organizer exists: ${organizer.fullname}`);
    }
    console.log(`   Organizer ID: ${organizer._id}`);

    // ─── 2. Reuse or create venue ───────────────────────────────────────────
    let venue = await Venue.findOne({ name: "Awolowo Hall (Awo)" });
    if (!venue) {
      venue = await Venue.create({
        name: "Awolowo Hall (Awo)",
        description: "Male hostel on OAU campus",
        location: { type: "Point", coordinates: [4.5645, 7.4832] },
      });
      console.log(`🏛️  Venue created: ${venue.name}`);
    } else {
      console.log(`🏛️  Venue reused: ${venue.name}`);
    }
    console.log(`   Venue ID: ${venue._id}`);

    // ─── 3. Delete old test events (avoid duplicates) ───────────────────────
    await Event.deleteMany({ title: "Campus Tech Fair 2026" });

    // ─── 4. Create event with the ORGANIZER (not admin) ─────────────────────
    const event = await Event.create({
      title: "Campus Tech Fair 2026",
      description: "Annual tech exhibition at OAU",
      organizer: organizer._id,       // ← organizer, NOT admin
      venue: venue._id,
      startTime: new Date("2026-12-01T10:00:00Z"),
      endTime: new Date("2026-12-01T16:00:00Z"),
    });
    console.log(`\n🎉 Event created: ${event.title}`);
    console.log(`   Event ID: ${event._id}`);

    // ─── 5. Print login + Postman info ──────────────────────────────────────
    console.log("\n═══════════════════════════════════════════════");
    console.log("📋 COPY THIS FOR POSTMAN:");
    console.log("═══════════════════════════════════════════════");
    console.log(`"eventId": "${event._id}"`);
    console.log("\n👤 ORGANIZER LOGIN CREDENTIALS:");
    console.log(`   identifier: "${ORGANIZER_EMAIL}"`);
    console.log(`   password:   "${ORGANIZER_PASSWORD}"`);
    console.log("═══════════════════════════════════════════════\n");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("❌ Failed:", error.message);
    if (error.errors) console.error(error.errors);
    await mongoose.disconnect();
    process.exit(1);
  }
}

seedTestEvent();