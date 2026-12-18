import { Router } from "../http.js";
import { addDistrict, select, updateDistrict, deleteDistrict, getDistrict } from "../controllers/district.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.route("/").post(addDistrict).get(reqFilter, getDistrict).put(updateDistrict).delete(deleteDistrict);

router.route("/select").get(reqFilter, select);

export default router;
