import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middlware.js";
import {
	createVenueSchema,
	updateVenueSchema,
} from "../vaildators/venue.validator.js";
import {
	listVenues,
	getVenue,
	createVenue,
	updateVenue,
	deleteVenue,
	searchPlacesForVenue,
} from "../controller/venue.controller.js";

const router = Router();

router.get("/", listVenues);
router.get("/search-places", protect, searchPlacesForVenue);
router.get("/:id", getVenue);
router.post("/", protect, restrictTo("admin"), validate(createVenueSchema), createVenue);
router.patch(
	"/:id",
	protect,
	restrictTo("admin"),
	validate(updateVenueSchema),
	updateVenue
);
router.delete("/:id", protect, restrictTo("admin"), deleteVenue);

export default router;