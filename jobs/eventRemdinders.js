import cron from "node-cron";
import Event from "../model/Event.model.js";
import Registration from "../model/Registration.model.js";
import { sendPushToUsers } from "../services/notification.service.js";

export const startReminderJob = () => {
  cron.schedule("*/15 * * * *", async () => {
    try {
      const now = new Date();
      const from = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      const to = new Date(now.getTime() + 2.25 * 60 * 60 * 1000);

      const events = await Event.find({
        startTime: { $gte: from, $lt: to },
        isPublished: true,
        isCancelled: false,
      })
        .populate("venue", "name")
        .limit(100)
        .lean();

      for (const event of events) {
        const attendeeIds = await Registration.distinct("user", {
          event: event._id,
          status: "registered",
        });
        if (attendeeIds.length === 0) continue;

        const { sent, failed } = await sendPushToUsers(
          attendeeIds,
          {
            title: "⏰ Starting in 2 hours!",
            body: `${event.title} at ${event.venue?.name || "venue"}`,
            data: { eventId: event._id.toString(), slug: event.slug },
          },
          "android"
        );
        console.log(
          `⏰ Reminder for ${event.title} → ${attendeeIds.length} attendees (${sent} sent, ${failed} failed)`
        );
      }
    } catch (error) {
      console.error("Reminder error:", error);
    }
  });
  console.log("⏰ Reminder job scheduled");
};
