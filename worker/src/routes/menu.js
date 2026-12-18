import { Router } from "../http.js";
const router = Router();
// controllers
import { addMenu, getMenu, updateMenu, deleteMenu, getHierarchicalMenu, select } from "../controllers/menu.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

router.route("/").post(addMenu).get(reqFilter, getMenu).put(updateMenu).delete(deleteMenu);
router.route("/hierarchical").get(getHierarchicalMenu);
router.route("/select").get(select);
export default router;
