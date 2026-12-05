import User from "../model/User.model.js";
import Event from "../model/Event.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js"; // ✅ Fixed
import { listUsersQuerySchema } from "../vaildators/admin.validator.js";
import {
  listAdminEventsQuerySchema,
  reviewEventSchema,
  verifyOrganizerSchema,
} from "../vaildators/admin.validator.js";

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalUsers, totalStudents, totalAdmins, totalOrganizers, bannedUsers, totalEvents] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ role: "organizer" }),
    User.countDocuments({ isBanned: true }),
    Event.countDocuments(),
  ]);

  const now = new Date();
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const monthlyCounts = await Event.aggregate([
    { $match: { createdAt: { $gte: firstMonth } } },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        },
        events: { $sum: 1 },
      },
    },
  ]);
  const countByMonth = new Map(
    monthlyCounts.map(({ _id, events }) => [`${_id.year}-${_id.month}`, events])
  );
  const monthlyEvents = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1));
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`;
    return {
      month: date.toLocaleString("en", { month: "short", timeZone: "UTC" }),
      events: countByMonth.get(key) || 0,
    };
  });

  res.status(200).json({
    success: true,
    data: {
      stats: {
        totalUsers,
        totalStudents,
        totalAdmins,
        totalOrganizers,
        bannedUsers,
        totalEvents,
        monthlyEvents,
      },
    },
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

  let responseUsers = users;
  if (role === "organizer") {
    const hostedEvents = await Event.aggregate([
      { $match: { organizer: { $in: users.map((user) => user._id) } } },
      { $group: { _id: "$organizer", count: { $sum: 1 } } },
    ]);
    const hostedCountById = new Map(hostedEvents.map(({ _id, count }) => [_id.toString(), count]));
    responseUsers = users.map((user) => ({
      ...user.toObject(),
      eventsHostedCount: hostedCountById.get(user._id.toString()) || 0,
    }));
  }

  res.status(200).json({
    success: true,
    data: { users: responseUsers, pagination: { total, page, limit, pages: Math.ceil(total / limit) } },
  });
});

export const getAdminEvents = asyncHandler(async (req, res) => {
  const { status, category, search, page, limit } = listAdminEventsQuerySchema.parse(req.query);
  const clauses = [];

  if (status === "pending" || status === "rejected") {
    clauses.push({ approvalStatus: status });
  } else if (status === "approved") {
    clauses.push({
      $or: [
        { approvalStatus: "approved" },
        { approvalStatus: { $exists: false }, isPublished: true },
      ],
    });
  } else if (status === "draft") {
    clauses.push({
      $or: [
        { approvalStatus: "draft" },
        { approvalStatus: { $exists: false }, isPublished: false },
      ],
    });
  } else if (status === "cancelled") {
    clauses.push({ isCancelled: true });
  }

  if (status !== "all" && status !== "cancelled") clauses.push({ isCancelled: { $ne: true } });
  if (category) clauses.push({ category });
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    clauses.push({
      $or: [
        { title: { $regex: escapedSearch, $options: "i" } },
        { description: { $regex: escapedSearch, $options: "i" } },
      ],
    });
  }

  const filter = clauses.length ? { $and: clauses } : {};
  const skip = (page - 1) * limit;
  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate("venue", "name category location")
      .populate("organizer", "fullname organizerProfile.organizationName isOrganizerVerified")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  const normalizedEvents = events.map((event) => {
    const value = event.toObject();
    value.approvalStatus = value.approvalStatus || (value.isPublished ? "approved" : "draft");
    return value;
  });

  res.json({
    success: true,
    data: {
      events: normalizedEvents,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    },
  });
});

export const reviewEvent = asyncHandler(async (req, res) => {
  const { action, note } = reviewEventSchema.parse(req.body);
  const event = await Event.findById(req.params.id);
  if (!event) throw new ApiError(404, "Event not found.");
  if (event.approvalStatus !== "pending") {
    throw new ApiError(409, "Only events awaiting review can be approved or rejected.");
  }

  event.approvalStatus = action === "approve" ? "approved" : "rejected";
  event.isPublished = action === "approve";
  event.reviewNote = action === "reject" ? note || null : null;
  await event.save();
  await event.populate("venue", "name category location");
  await event.populate("organizer", "fullname organizerProfile.organizationName isOrganizerVerified");

  res.json({
    success: true,
    message: action === "approve" ? "Event approved and published." : "Event rejected.",
    data: { event },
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

export const verifyOrganizer = asyncHandler(async (req, res) => {
  const { verified } = verifyOrganizerSchema.parse(req.body);
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: "organizer" },
    { isOrganizerVerified: verified },
    { new: true, runValidators: true }
  ).select("-password -fcmTokens");
  if (!user) throw new ApiError(404, "Organizer not found.");

  res.status(200).json({
    success: true,
    message: verified ? "Organizer verified." : "Organizer verification removed.",
    data: { user },
  });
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