import { Router } from "../http.js";
// controllers
import { addResultAndCertificates, select, updateResultAndCertificates, deleteResultAndCertificates, getResultAndCertificates } from "../controllers/resultAndCertificates.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

// Legacy results store — nothing public reads it, so keep it staff-only.
const staff = [protect, authorize("Admin", "District Admin")];

router.route("/").post(...staff, addResultAndCertificates).get(reqFilter, ...staff, getResultAndCertificates).put(...staff, updateResultAndCertificates).delete(...staff, deleteResultAndCertificates);

router.route("/select").get(reqFilter, ...staff, select);

export default router;
