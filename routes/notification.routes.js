import { Router } from "express";
import { protect } from "../middleware/auth.middleware.js";
import { registerFcmToken, registerDeviceToken, unregisterDeviceToken, listNotifications, markAsRead, markAllAsRead, deleteNotification } from "../controller/notification.controller.js";

const router = Router();
router.use(protect);

router.post("/register-device", registerDeviceToken);
router.post("/register-token", registerFcmToken);
router.post("/unregister-device", unregisterDeviceToken);
router.get("/", listNotifications);
router.patch("/read-all", markAllAsRead);
router.patch("/:id/read", markAsRead);
router.delete("/:id", deleteNotification);

export default router;