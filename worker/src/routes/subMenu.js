import { Router } from "../http.js";
const router = Router();
// controllers
import { addSubMenu, getSubMenu, updateSubMenu, deleteSubMenu } from "../controllers/subMenu.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

router.route("/").post(addSubMenu).get(reqFilter, getSubMenu).put(updateSubMenu).delete(deleteSubMenu);

export default router;
