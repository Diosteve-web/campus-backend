import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middlware.js";
import {
  createEventSchema,
  updateEventSchema,
} from "../vaildators/event.valiadtor.js";
import {
  getEvents,
  getEvent,
  getMyEvents,
  createEvent,
  updateEvent,
  deleteEvent,
} from "../controller/event.controller.js";

const router = Router();

router.get("/", getEvents);
router.get("/mine", protect, restrictTo("organizer", "admin"), getMyEvents);
router.get("/:id", getEvent);

router.post("/", protect, restrictTo("organizer", "admin"), validate(createEventSchema), createEvent);
router.patch(
  "/:id",
  protect,
  restrictTo("organizer", "admin"),
  validate(updateEventSchema),
  updateEvent
);
router.delete("/:id", protect, restrictTo("organizer", "admin"), deleteEvent);

export default router;