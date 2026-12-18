import { Router } from "../http.js";
import {
  addQuestion,
  addBulkQuestions,
  bulkUploadQuestions,
  getQuestions,
  updateQuestion,
  deleteQuestion,
  getQuestionCount,
  reorderQuestions,
} from "../controllers/questionPool.js";
import { protect } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router
  .route("/")
  .post(protect, addQuestion)
  .get(reqFilter, protect, getQuestions)
  .put(protect, updateQuestion)
  .delete(protect, deleteQuestion);

router.post("/bulk", protect, addBulkQuestions);
// multipart bodies are parsed by the Router itself (req.files.file[0]), replacing multer's memoryUpload.single("file")
router.post("/bulk-upload", protect, bulkUploadQuestions);
router.get("/count", protect, getQuestionCount);
router.put("/reorder", protect, reorderQuestions);

export default router;
