import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middlware.js";
import {
  updateRoleSchema,
  banUserSchema,
  listAdminEventsQuerySchema,
  reviewEventSchema,
  verifyOrganizerSchema,
} from "../vaildators/admin.validator.js";
import {
  getDashboardStats, listUsers, getUserById,
  updateUserRole, banUser, deleteUser, getAdminEvents, reviewEvent, verifyOrganizer,
} from "../controller/admin.Controller.js";

const router = Router();
router.use(protect, restrictTo("admin"));

router.get("/stats", getDashboardStats);
router.get("/events", validate(listAdminEventsQuerySchema, "query"), getAdminEvents);
router.patch("/events/:id/review", validate(reviewEventSchema), reviewEvent);
router.get("/users", listUsers);
router.get("/users/:id", getUserById);
router.patch("/users/:id/role", validate(updateRoleSchema), updateUserRole);
router.patch("/users/:id/ban", validate(banUserSchema), banUser);
router.patch("/users/:id/verify", validate(verifyOrganizerSchema), verifyOrganizer);
router.delete("/users/:id", deleteUser);

export default router;