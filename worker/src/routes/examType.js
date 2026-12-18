import { Router } from "../http.js";
// controllers
import { addExamType, select, updateExamType, deleteExamType, getExamType } from "../controllers/examType.js";
// middleware
import { reqFilter } from "../middleware/filter.js";
import { protect } from "../middleware/auth.js";

const router = Router();

// Adding / editing an exam needs a signed-in admin (they were open to anyone).
router.route("/").post(protect, addExamType).get(reqFilter, getExamType).put(protect, updateExamType).delete(deleteExamType);

router.route("/select").get(reqFilter, select);

export default router;
