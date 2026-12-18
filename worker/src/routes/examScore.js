import { Router } from "../http.js";
// controllers
import { addExamScore, updateExamScore, deleteExamScore, getExamScore, select, updateGradesForExamScores, getAreasByDistrict, getMarkEntryReport } from "../controllers/examScore.js";
import { getRankList } from "../controllers/rankList.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

// Results are only for Admin (all districts) and District Admin (own district,
// enforced in the controller). No other role uses these endpoints.
const resultRoles = authorize("Admin", "District Admin");

router.route("/").post(protect, resultRoles, addExamScore).get(reqFilter, protect, resultRoles, getExamScore).put(protect, resultRoles, updateExamScore).delete(protect, resultRoles, deleteExamScore);

router.route("/select").get(reqFilter, protect, resultRoles, select);
router.route("/areas-by-district").get(protect, resultRoles, getAreasByDistrict);
router.route("/mark-entry-report").get(protect, resultRoles, getMarkEntryReport);
// Recomputes every grade — Admin only (scripts/recompute-exam-score-grades.js does the same offline).
router.put("/update", protect, authorize("Admin"), updateGradesForExamScores);

// Phase 2.6 — rank list.
// Lists names, register numbers, marks and grades of whole cohorts — staff only
// (it used to be open to anyone, published or not).
router.get("/ranklist", reqFilter, protect, resultRoles, getRankList);

export default router;
