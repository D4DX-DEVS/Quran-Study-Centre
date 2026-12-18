import { Router } from "../http.js";
const router = Router();
import { getStats, runReset } from "../controllers/dataReset.js";
import { protect } from "../middleware/auth.js";

router.get("/stats", protect, getStats);
router.post("/", protect, runReset);

export default router;
