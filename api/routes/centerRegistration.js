const router = require("express").Router();
const { createCenterRegistration, getCenterRegistration, updateCenterRegistration, deleteCenterRegistration, select, downloadAffiliation, getCentersByArea, getCentersByDistrict, bulkReassignDistrict, syncDistrictFromArea } = require("../controllers/centerRegistration");

// middleware
const { protect, authorize, optionalProtect } = require("../middleware/auth");
const { requireFeature } = require("../middleware/featureSwitch");
const { reqFilter } = require("../middleware/filter");

// FR-05.2: the public Centre Affiliation form is refused while its switch is OFF
// (signed-in staff adding centres from the admin panel are not limited).
router.route("/").post(optionalProtect, requireFeature("centerRegistration"), createCenterRegistration).get(reqFilter, protect, getCenterRegistration).put(updateCenterRegistration).delete(deleteCenterRegistration);

router.get("/select", reqFilter, select);
router.get("/area", reqFilter, getCentersByArea);
router.get("/by-district", reqFilter, getCentersByDistrict);
router.get("/download-affiliation", reqFilter, downloadAffiliation);
router.patch("/bulk-district", protect, bulkReassignDistrict);
router.post("/sync-district-from-area", protect, syncDistrictFromArea);

module.exports = router;
