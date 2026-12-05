import Event from "../model/Event.model.js";
import User from "../model/User.model.js";
import Venue from "../model/Venue.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  parseSearchQuery,
  generateEventDescription,
  answerCampusQuestion,
} from "../services/ai.service.js";

export const aiSearch = asyncHandler(async (req, res) => {
  const { query } = req.body;
  const filters = await parseSearchQuery(query);

  const mongoFilter = { isPublished: true, isCancelled: false };
  if (filters.category) mongoFilter.category = filters.category;
  if (filters.keywords) {
    mongoFilter.$or = [
      { title: { $regex: filters.keywords, $options: "i" } },
      { description: { $regex: filters.keywords, $options: "i" } },
    ];
  }
  if (filters.isUpcoming) mongoFilter.startTime = { $gte: new Date() };

  const events = await Event.find(mongoFilter)
    .populate("venue", "name category location")
    .populate("organizer", "fullname")
    .sort({ startTime: 1 })
    .limit(20);

  res.json({ success: true, count: events.length, data: { events, parsedFilters: filters } });
});

export const aiDescribe = asyncHandler(async (req, res) => {
  const { title, notes, category, venueName } = req.body;
  const description = await generateEventDescription({ title, notes, category, venueName: venueName || "TBD" });
  res.json({ success: true, data: { description } });
});

export const aiRag = asyncHandler(async (req, res) => {
  const { query } = req.body;
  const now = new Date();
  const isAdmin = req.user.role === "admin";
  const eventScope = isAdmin ? {} : { organizer: req.user._id };
  const tokens = [...new Set(query.toLowerCase().match(/[a-z0-9]{3,}/g) || [])].slice(0, 6);
  const searchTerms = tokens.map((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = { $regex: escaped, $options: "i" };
    return [
      { title: expression },
      { description: expression },
      { category: expression },
      { tags: expression },
    ];
  }).flat();

  const [totalEvents, statusRows, upcomingEvents, pendingEvents, matchedEvents, matchingVenues] =
    await Promise.all([
      Event.countDocuments(eventScope),
      Event.aggregate([
        { $match: eventScope },
        {
          $project: {
            status: {
              $cond: [
                "$isCancelled",
                "cancelled",
                { $ifNull: ["$approvalStatus", { $cond: ["$isPublished", "approved", "draft"] }] },
              ],
            },
          },
        },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Event.find({ ...eventScope, isPublished: true, isCancelled: false, startTime: { $gte: now } })
        .select("title category startTime endTime approvalStatus")
        .populate("venue", "name")
        .sort({ startTime: 1 })
        .limit(5),
      Event.find({ ...eventScope, approvalStatus: "pending", isCancelled: { $ne: true } })
        .select("title category startTime approvalStatus")
        .populate("venue", "name")
        .sort({ createdAt: -1 })
        .limit(5),
      tokens.length
        ? Event.find({ ...eventScope, isCancelled: { $ne: true }, $or: searchTerms })
          .select("title description category startTime isPublished approvalStatus")
          .populate("venue", "name")
          .sort({ startTime: 1 })
          .limit(5)
        : Promise.resolve([]),
      Venue.find(
        tokens.length
          ? {
            isActive: true,
            $or: tokens.map((token) => ({
              name: { $regex: token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
            })),
          }
          : { isActive: true }
      )
        .select("name category description")
        .sort({ name: 1 })
        .limit(5),
    ]);

  const eventCounts = Object.fromEntries(statusRows.map(({ _id, count }) => [_id, count]));
  const context = {
    scope: isAdmin ? "all dashboard records" : "the signed-in organizer's own events",
    generatedAt: now.toISOString(),
    events: {
      total: totalEvents,
      pending: eventCounts.pending || 0,
      approved: eventCounts.approved || 0,
      drafts: eventCounts.draft || 0,
      rejected: eventCounts.rejected || 0,
      cancelled: eventCounts.cancelled || 0,
      pendingExamples: pendingEvents,
      upcoming: upcomingEvents,
      matchingQuestion: matchedEvents,
    },
    matchingVenues,
  };

  if (isAdmin) {
    const [totalUsers, totalOrganizers, organizers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "organizer" }),
      User.find({ role: "organizer" })
        .select("fullname organizerProfile.organizationName isOrganizerVerified createdAt")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);
    context.users = { total: totalUsers, organizers: totalOrganizers };
    context.recentOrganizers = organizers;
  }

  const answer = await answerCampusQuestion({ query, context });
  res.json({ success: true, data: { answer, scope: context.scope } });
});