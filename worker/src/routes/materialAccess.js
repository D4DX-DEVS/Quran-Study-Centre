import { Router } from "../http.js";
import { getList, updatePassword, verify, getAttendance, getResults } from "../controllers/materialAccess.js";
import { protect, protectMaterialAccess } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.post("/verify", verify);
router.get("/attendance", protectMaterialAccess, getAttendance);
router.get("/results", protectMaterialAccess, getResults);

router.route("/").get(reqFilter, protect, getList).put(protect, updatePassword);

export default router;
