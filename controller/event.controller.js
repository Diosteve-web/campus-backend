import Event from "../model/Event.model.js";
import Venue from "../model/Venue.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

export const createEvent = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    venue,
    startTime,
    endTime,
    capacity,
    coverImage,
    tags,
    saveDraft = false,
  } = req.body;

  if (new Date(startTime) <= new Date()) {
    throw new ApiError(400, "Start time must be in the future.");
  }
  if (new Date(endTime) <= new Date(startTime)) {
    throw new ApiError(400, "End time must be after start time.");
  }

  const venueExists = await Venue.findById(venue);
  if (!venueExists) throw new ApiError(404, "Venue not found.");

  const isAdmin = req.user.role === "admin";
  const approvalStatus = saveDraft ? "draft" : isAdmin ? "approved" : "pending";
  const event = await Event.create({
    title,
    description,
    category,
    venue,
    startTime,
    endTime,
    capacity,
    coverImage,
    tags,
    organizer: req.user._id,
    isPublished: isAdmin && !saveDraft,
    approvalStatus,
  });

  await event.populate("venue", "name category location");
  await event.populate("organizer", "fullname");

  res.status(201).json({
    success: true,
    message: "Event created.",
    data: { event },
  });
});

export const getEvents = asyncHandler(async (req, res) => {
  const { category, search, from, to } = req.query;
  const now = new Date();
  const startTime = { $gte: now };
  const filter = { isPublished: true, isCancelled: false };

  if (category) filter.category = category;
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.title = { $regex: escapedSearch, $options: "i" };
  }

  if (from) {
    const fromDate = new Date(from);
    if (Number.isNaN(fromDate.getTime())) throw new ApiError(400, "Invalid from date.");
    if (fromDate > startTime.$gte) startTime.$gte = fromDate;
  }
  if (to) {
    const toDate = new Date(to);
    if (Number.isNaN(toDate.getTime())) throw new ApiError(400, "Invalid to date.");
    startTime.$lte = toDate;
  }
  filter.startTime = startTime;

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate("venue", "name category location")
      .populate("organizer", "fullname")
      .sort({ startTime: 1 })
      .skip(skip)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      events,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    },
  });
});

export const listEvents = getEvents;

export const getEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id)
    .populate("venue", "name category location")
    .populate("organizer", "fullname email");

  if (!event) throw new ApiError(404, "Event not found.");
  res.json({ success: true, data: { event } });
});

export const getMyEvents = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const filter = { organizer: req.user._id };

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate("venue", "name category")
      .sort({ startTime: 1 })
      .skip(skip)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      events,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    },
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new ApiError(404, "Event not found.");

  const isOwner = event.organizer.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) throw new ApiError(403, "You can only edit your own events.");

  const updates = req.body;
  const nextStartTime = updates.startTime ?? event.startTime;
  const nextEndTime = updates.endTime ?? event.endTime;

  if (new Date(nextStartTime) <= new Date()) {
    throw new ApiError(400, "Start time must be in the future.");
  }
  if (new Date(nextEndTime) <= new Date(nextStartTime)) {
    throw new ApiError(400, "End time must be after start time.");
  }
  if (updates.venue && !(await Venue.findById(updates.venue))) {
    throw new ApiError(404, "Venue not found.");
  }

  Object.assign(event, updates);
  if (!isAdmin) {
    event.approvalStatus = "pending";
    event.isPublished = false;
    event.reviewNote = null;
  }
  await event.save();

  res.json({ success: true, message: "Event updated.", data: { event } });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new ApiError(404, "Event not found.");

  const isOwner = event.organizer.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) throw new ApiError(403, "You can only delete your own events.");

  await event.deleteOne();
  res.json({ success: true, message: "Event deleted." });
});