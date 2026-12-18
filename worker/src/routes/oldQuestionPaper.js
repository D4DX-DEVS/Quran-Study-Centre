import { Router } from "../http.js";
import { addOldQuestionPaper, select, updateOldQuestionPaper, deleteOldQuestionPaper, getOldQuestionPaper } from "../controllers/oldQuestionPapers.js";
import { reqFilter } from "../middleware/filter.js";
import { getS3Middleware } from "../middleware/s3client.js";
import getUploadMiddleware from "../middleware/upload.js";

const router = Router();

router
  .route("/")
  .post(getUploadMiddleware("uploads/oldQuestions", ["attachment"]), getS3Middleware(["attachment"]), addOldQuestionPaper)
  .get(reqFilter, getOldQuestionPaper)
  .put(getUploadMiddleware("uploads/oldQuestions", ["attachment"]), getS3Middleware(["attachment"]), updateOldQuestionPaper)
  .delete(deleteOldQuestionPaper);

router.route("/select").get(reqFilter, select);

router.get("/get-old-question-paper", getOldQuestionPaper);

export default router;
