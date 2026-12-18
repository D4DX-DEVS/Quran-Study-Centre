import { Router } from "../http.js";
// controllers
import { addArea, select, updateArea, deleteArea, getArea, getAreaByDistrict } from "../controllers/area.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.route("/").post(addArea).get(reqFilter, protect, getArea).put(updateArea).delete(deleteArea);

router.get("/select", reqFilter, select);
router.get("/get-area-by-district", reqFilter, getAreaByDistrict);

export default router;
