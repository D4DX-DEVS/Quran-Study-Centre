import { Router } from "../http.js";
const router = Router();
//controllers
import { addMenuRole, getMenuRole, updateMenuRole, deleteMenuRole } from "../controllers/menuRole.js";
//middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

router.route("/").post(protect, addMenuRole).get(reqFilter, protect, getMenuRole).put(protect, updateMenuRole).delete(protect, deleteMenuRole);

export default router;
