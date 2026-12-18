import { Router } from "../http.js";
const router = Router();
// controllers
import {
  addErrorLog,
  getErrorLog,
  updateErrorLog,
  deleteErrorLog,
  select,
} from "../controllers/errorLog.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

router
  .route("/")
  .post(protect, addErrorLog)
  .get(reqFilter, protect, getErrorLog)
  .put(protect, updateErrorLog)
  .delete(protect, deleteErrorLog);

router.get("/select", reqFilter, protect, select);

export default router;
