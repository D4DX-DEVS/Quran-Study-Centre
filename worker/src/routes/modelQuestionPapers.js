import { Router } from "../http.js";
import { addModelQuestionPaper, updateModelQuestionPaper, deleteModelQuestionPaper, getModelQuestionPaper } from "../controllers/modelQuestionPapers.js";
import { protect, authorize, optionalProtect } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";
import { getS3Middleware } from "../middleware/s3client.js";
import getUploadMiddleware from "../middleware/upload.js";

const router = Router();

// Same upload pipeline as the Question Bank, into its own folder. Writes are
// Admin-only; reads are public (gated by the Landing Page Settings switch).
const upload = [getUploadMiddleware("uploads/modelQuestions", ["attachment"]), getS3Middleware(["attachment"])];

router
  .route("/")
  .post(protect, authorize("Admin"), ...upload, addModelQuestionPaper)
  .get(reqFilter, optionalProtect, getModelQuestionPaper)
  .put(protect, authorize("Admin"), ...upload, updateModelQuestionPaper)
  .delete(protect, authorize("Admin"), deleteModelQuestionPaper);

export default router;
