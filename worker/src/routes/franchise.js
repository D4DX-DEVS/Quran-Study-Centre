import { Router } from "../http.js";
//controllers
import { createFranchise, getFranchise, updateFranchise, deleteFranchise, select, getFranchiseMobile } from "../controllers/franchise.js";
//middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";
import { getS3Middleware } from "../middleware/s3client.js";
import getUploadMiddleware from "../middleware/upload.js";

const router = Router();

router
  .route("/")
  .post(protect, getUploadMiddleware("uploads/franchise", ["logo"]), getS3Middleware(["logo"]), createFranchise)
  .get(protect, reqFilter, getFranchise)
  .put(protect, getUploadMiddleware("uploads/franchise", ["logo"]), getS3Middleware(["logo"]), updateFranchise)
  .delete(protect, deleteFranchise);
router.get("/select", reqFilter, select);
router.get("/getFranchise", reqFilter, getFranchiseMobile);

export default router;
