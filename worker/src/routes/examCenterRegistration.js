import { Router } from "../http.js";
import { createExamCenterRegistration, getExamCenterRegistration, updateExamCenterRegistration, deleteExamCenterRegistration, select, getCenterByDistrict } from "../controllers/examCenterRegistration.js";

// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.route("/").post(protect, createExamCenterRegistration).get(reqFilter, protect, getExamCenterRegistration).put(protect, updateExamCenterRegistration).delete(protect, deleteExamCenterRegistration);

router.get("/select", select);
router.get("/center-by-district", getCenterByDistrict);

export default router;
