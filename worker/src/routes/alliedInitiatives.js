import { Router } from "../http.js";
import { getAlliedInitiatives, updateAlliedInitiative } from "../controllers/alliedInitiatives.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

// FR-09: anyone can read; only the State Admin (role "Admin") can change them.
router.get("/", getAlliedInitiatives);
router.put("/:key", protect, authorize("Admin"), updateAlliedInitiative);

export default router;
