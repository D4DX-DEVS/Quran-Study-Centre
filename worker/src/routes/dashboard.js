import { Router } from "../http.js";
//controllers
import { count, patientCount } from "../controllers/dashboard.js";
//middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.route("/").get(protect, reqFilter, count);
router.route("/dietitian").get(protect, reqFilter, patientCount);

export default router;
