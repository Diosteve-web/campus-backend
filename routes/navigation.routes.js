import { Router } from "express";
import { protect } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middlware.js";
import {
  getRouteSchema,
  getRouteToVenueSchema,
} from "../vaildators/navigation.vaildator.js";
import {
  getMapOverview,
  getRouteToEvent,
  getRouteToVenue,
} from "../controller/navigation.controller.js";

const router = Router();
router.use(protect);

router.get("/map-overview", getMapOverview);
router.post("/route", validate(getRouteSchema), getRouteToEvent);
router.post("/route-to-venue", validate(getRouteToVenueSchema), getRouteToVenue);

export default router;