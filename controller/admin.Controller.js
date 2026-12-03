import User from "../model/User.model.js";
import Event from "../model/Event.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js"; // ✅ Fixed
import { listUsersQuerySchema } from "../vaildators/admin.validator.js";

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalUsers, totalStudents, totalAdmins, totalOrganizers, bannedUsers] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ role: "organizer" }),
    User.countDocuments({ isBanned: true }),
  ]);

  res.status(200).json({
    success: true,
    data: { stats: { totalUsers, totalStudents, totalAdmins, totalOrganizers, bannedUsers } },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const parsedQuery = listUsersQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) throw new ApiError(400, parsedQuery.error.issues[0].message);

  const { role, search, page, limit } = parsedQuery.data;

  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { fullname: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
      { matricNumber: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter).select("-password -fcmTokens").sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { users, pagination: { total, page, limit, pages: Math.ceil(total / limit) } },
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-password -fcmTokens");
  if (!user) throw new ApiError(404, "User not found.");
  res.status(200).json({ success: true, data: { user } });
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (req.params.id.toLowerCase() === req.user._id.toString().toLowerCase() && role !== "admin") {
    throw new ApiError(400, "You cannot demote yourself.");
  }

  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true }).select("-password -fcmTokens");
  if (!user) throw new ApiError(404, "User not found.");

  res.status(200).json({ success: true, message: `User role updated to ${role}.`, data: { user } });
});

export const banUser = asyncHandler(async (req, res) => {
  const { banned } = req.body;
  if (req.params.id.toLowerCase() === req.user._id.toString().toLowerCase()) {
    throw new ApiError(400, "You cannot ban yourself.");
  }

  const user = await User.findByIdAndUpdate(req.params.id, { isBanned: banned }, { new: true }).select("-password -fcmTokens");
  if (!user) throw new ApiError(404, "User not found.");

  res.status(200).json({ success: true, message: banned ? "User banned." : "User unbanned.", data: { user } });
});

export const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id.toLowerCase() === req.user._id.toString().toLowerCase()) {
    throw new ApiError(400, "You cannot delete your own account.");
  }

  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new ApiError(404, "User not found.");

  await Event.deleteMany({ organizer: user._id });
  res.status(200).json({ success: true, message: "User deleted." });
});