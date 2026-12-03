import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middlware.js";
import { createGroupSchema } from "../vaildators/group.validator.js";
import {
  createGroup,
  getGroupByEvent,
  listMessages,
  joinGroup,
} from "../controller/group.controller.js";

const router = Router();

router.use(protect); // all group routes need login

router.post("/", restrictTo("organizer", "admin"), validate(createGroupSchema), createGroup);
router.get("/event/:eventId", getGroupByEvent);
router.get("/:id/messages", listMessages);
router.post("/:id/join", joinGroup);

export default router;