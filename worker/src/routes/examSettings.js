import { Router } from "../http.js";
import { getCurrent, update } from "../controllers/examSettings.js";
import { protect } from "../middleware/auth.js";

const router = Router();

router.get("/", protect, getCurrent);
router.put("/", protect, update);

export default router;
