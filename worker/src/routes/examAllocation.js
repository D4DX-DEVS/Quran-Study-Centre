import { Router } from "../http.js";
import { recompute, summary, override } from "../controllers/examAllocation.js";
import { protect } from "../middleware/auth.js";

const router = Router();

router.post("/recompute", protect, recompute);
router.get("/summary", protect, summary);
router.patch("/override", protect, override);

export default router;
