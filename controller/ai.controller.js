import Event from "../model/Event.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parseSearchQuery, generateEventDescription } from "../services/ai.service.js";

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