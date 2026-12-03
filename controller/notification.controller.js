import Notification from "../model/Notification.model.js";
import User from "../model/User.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

export const registerFcmToken = asyncHandler(async (req, res) => {
  const { token, platform = "unknown" } = req.body;
  const platforms = ["web", "android", "ios", "unknown"];

  if (typeof token !== "string" || !token.trim()) {
    throw new ApiError(400, "A valid token is required.");
  }
  if (!platforms.includes(platform)) {
    throw new ApiError(400, "Platform must be web, android, ios, or unknown.");
  }

  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(404, "User not found.");

  user.fcmTokens = (user.fcmTokens || []).filter(
    (entry) => entry.token !== token
  );
  user.fcmTokens.push({ token, platform });
  await user.save();

  res.status(200).json({ message: "Token registered" });
});

// ─── POST /api/notifications/register-device ────────────────────────────────
export const registerDeviceToken = asyncHandler(async (req, res) => {
  const { token, platform } = req.body;

  if (!token || !platform) {
    throw new ApiError(400, "Token and platform are required.");
  }
  if (!["ios", "android"].includes(platform)) {
    throw new ApiError(400, "Platform must be 'ios' or 'android'.");
  }

  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(404, "User not found.");

  user.fcmTokens = (user.fcmTokens || []).filter((entry) => entry.token !== token);

  user.fcmTokens.push({ token, platform });

  await user.save();

  res.status(200).json({
    success: true,
    message: "Device registered for push notifications.",
  });
});

// ─── POST /api/notifications/unregister-device ──────────────────────────────
export const unregisterDeviceToken = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) throw new ApiError(400, "Token is required.");

  await User.updateOne(
    { _id: req.user.id },
    { $pull: { fcmTokens: { token } } }
  );

  res.status(200).json({
    success: true,
    message: "Device unregistered from push notifications.",
  });
});

// ─── GET /api/notifications ─────────────────────────────────────────────────
export const listNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly } = req.query;

  const filter = { recipient: req.user.id };
  if (unreadOnly === "true") filter.isRead = false;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ recipient: req.user.id, isRead: false }),
  ]);

  res.status(200).json({
    success: true,
    count: notifications.length,
    data: { notifications, unreadCount },
  });
});

// ─── PATCH /api/notifications/:id/read ──────────────────────────────────────
export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user.id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );

  if (!notification) throw new ApiError(404, "Notification not found.");

  res.status(200).json({ success: true, data: { notification } });
});

// ─── PATCH /api/notifications/read-all ──────────────────────────────────────
export const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user.id, isRead: false },
    { isRead: true, readAt: new Date() }
  );

  res.status(200).json({
    success: true,
    message: "All notifications marked as read.",
  });
});

// ─── DELETE /api/notifications/:id ──────────────────────────────────────────
export const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user.id,
  });

  if (!notification) throw new ApiError(404, "Notification not found.");

  res.status(200).json({
    success: true,
    message: "Notification deleted.",
  });
});