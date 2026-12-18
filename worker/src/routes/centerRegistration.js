import { Router } from "../http.js";
import { createCenterRegistration, getCenterRegistration, updateCenterRegistration, deleteCenterRegistration, select, downloadAffiliation, getCentersByArea, getCentersByDistrict, bulkReassignDistrict, syncDistrictFromArea } from "../controllers/centerRegistration.js";

// middleware
import { protect, authorize, optionalProtect } from "../middleware/auth.js";
import { requireFeature } from "../middleware/featureSwitch.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

// FR-05.2: the public Centre Affiliation form is refused while its switch is OFF
// (signed-in staff adding centres from the admin panel are not limited).
router.route("/").post(optionalProtect, requireFeature("centerRegistration"), createCenterRegistration).get(reqFilter, protect, getCenterRegistration).put(updateCenterRegistration).delete(deleteCenterRegistration);

router.get("/select", reqFilter, select);
router.get("/area", reqFilter, getCentersByArea);
router.get("/by-district", reqFilter, getCentersByDistrict);
router.get("/download-affiliation", reqFilter, downloadAffiliation);
router.patch("/bulk-district", protect, bulkReassignDistrict);
router.post("/sync-district-from-area", protect, syncDistrictFromArea);

export default router;
