import axios from "axios";
import { ApiError } from "../utils/ApiError.js";

const OSRM_BASE =
  process.env.OSRM_BASE_URL || "https://router.project-osrm.org/route/v1";
const PROFILE_MAP = { walking: "foot", driving: "driving", cycling: "bike" };

const formatDistance = (meters) =>
  meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;

const formatDuration = (seconds) => {
  if (seconds < 60) return `${Math.round(seconds)} sec`;

  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
};

const humanizeStep = (step) => {
  const type = step.maneuver?.type;
  const modifier = step.maneuver?.modifier || "straight";
  const street = step.name?.trim() || "the road";
  let instruction;

  switch (type) {
    case "depart":
      instruction = `Head out on ${street}`;
      break;
    case "arrive":
      instruction = "You have arrived at your destination";
      break;
    case "turn":
      instruction = `Turn ${modifier} onto ${street}`;
      break;
    case "fork":
      instruction = `Keep ${modifier} onto ${street}`;
      break;
    case "roundabout":
      instruction = `Take the roundabout onto ${street}`;
      break;
    case "merge":
      instruction = `Merge ${modifier} onto ${street}`;
      break;
    case "end of road":
      instruction = `Continue onto ${street}`;
      break;
    default:
      instruction = `Continue on ${street}`;
  }

  return instruction.replace(/\s+/g, " ").trim();
};

export const getDirections = async (from, to, mode = "walking") => {
  const profile = PROFILE_MAP[mode];
  if (!profile) throw new ApiError(400, `Unsupported travel mode: ${mode}`);

  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${OSRM_BASE}/${profile}/${coords}`;
  let data;

  try {
    ({ data } = await axios.get(url, {
      params: { overview: "full", steps: true, geometries: "polyline" },
      timeout: 10000,
    }));
  } catch (error) {
    throw new ApiError(502, `OSRM routing service unavailable: ${error.message}`);
  }

  if (data?.code !== "Ok" || !data.routes?.length) {
    throw new ApiError(400, `Routing failed: ${data?.code || "No route found"}`);
  }

  const route = data.routes[0];
  const leg = route.legs?.[0];
  if (!leg) throw new ApiError(400, "Routing failed: No route leg found");

  return {
    steps: leg.steps.map((step) => ({
      instruction: humanizeStep(step),
      distance: formatDistance(step.distance),
      duration: formatDuration(step.duration),
    })),
    polyline: route.geometry,
    totalDistance: formatDistance(route.distance),
    totalDuration: formatDuration(route.duration),
  };
};