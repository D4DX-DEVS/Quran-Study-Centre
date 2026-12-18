import { Router } from "../http.js";
const router = Router();
//controllers
import { addSubMenuRole, getSubMenuRole, updateSubMenuRole, deleteSubMenuRole } from "../controllers/subMenuRole.js";
//middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

router.route("/").post(protect, addSubMenuRole).get(reqFilter, protect, getSubMenuRole).put(protect, updateSubMenuRole).delete(protect, deleteSubMenuRole);

export default router;
