import Event from "../model/Event.model.js";
import Venue from "../model/Venue.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { getDirections } from "../services/navigation.service.js";

export const getRouteToEvent = asyncHandler(async (req, res) => {
  const { from, eventId } = req.body;
  const event = await Event.findById(eventId).populate("venue");
  if (!event || !event.venue) throw new ApiError(404, "Event or venue not found.");

  const [lng, lat] = event.venue.location.coordinates;
  const route = await getDirections(from, { lat, lng });

  res.json({
    success: true,
    data: { destination: { name: event.venue.name, lat, lng }, route },
  });
});

export const getRouteToVenue = asyncHandler(async (req, res) => {
  const { from, venueId } = req.body;
  const venue = await Venue.findById(venueId);
  if (!venue) throw new ApiError(404, "Venue not found.");

  const [lng, lat] = venue.location.coordinates;
  const route = await getDirections(from, { lat, lng });

  res.json({
    success: true,
    data: { destination: { name: venue.name, lat, lng }, route },
  });
});

export const getMapOverview = asyncHandler(async (req, res) => {
  const { lat, lng, zoom } = req.query;
  if (lat === undefined || lng === undefined) {
    throw new ApiError(400, "lat and lng query params are required.");
  }

  const latNum = Number.parseFloat(lat);
  const lngNum = Number.parseFloat(lng);
  const zoomNum = Number.parseInt(zoom ?? "16", 10);

  if (
    !Number.isFinite(latNum) ||
    !Number.isFinite(lngNum) ||
    !Number.isFinite(zoomNum) ||
    latNum < -90 ||
    latNum > 90 ||
    lngNum < -180 ||
    lngNum > 180 ||
    zoomNum < 0 ||
    zoomNum > 22
  ) {
    throw new ApiError(400, "Invalid map coordinates or zoom.");
  }

  res.json({
    success: true,
    data: {
      center: { lat: latNum, lng: lngNum },
      zoom: zoomNum,
      mapStyleUrl: process.env.MAP_STYLE_URL || "https://tiles.waymorphic.com/style.json",
      attribution: "© OpenStreetMap contributors",
    },
  });
});