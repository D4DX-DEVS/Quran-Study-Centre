import { Router } from "../http.js";
// controllers
import { addFloatingSettings, select, updateFloatingSettings, deleteFloatingSettings, getFloatingSettings } from "../controllers/floatingMenuSettings.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

// GET is public (the landing page reads it). Writes include the "Result" publication
// switch, so only the state Admin may change them.
router.route("/").post(protect, authorize("Admin"), addFloatingSettings).get(reqFilter, getFloatingSettings).put(protect, authorize("Admin"), updateFloatingSettings).delete(protect, authorize("Admin"), deleteFloatingSettings);

router.route("/select").get(reqFilter, protect, select);

export default router;
