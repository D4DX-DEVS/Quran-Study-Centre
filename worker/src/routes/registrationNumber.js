import { Router } from "../http.js";
import { generate } from "../controllers/registrationNumber.js";
import { protect } from "../middleware/auth.js";

const router = Router();

router.post("/generate", protect, generate);

export default router;
