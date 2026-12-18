import { Router } from "../http.js";
import { getFilterOptions, getStickerList, getStickerExportList, getStickerDetail } from "../controllers/examCenterStickers.js";
import { protect } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.get("/select", reqFilter, protect, getFilterOptions);
router.get("/list", reqFilter, protect, getStickerList);
router.get("/export-list", reqFilter, protect, getStickerExportList);
router.get("/:examCenterId", reqFilter, protect, getStickerDetail);

export default router;
