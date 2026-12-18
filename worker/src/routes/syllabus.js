import { Router } from "../http.js";
import { addSyllabus, updateSyllabus, deleteSyllabus, getSyllabus, select } from "../controllers/syllabus.js";
import { reqFilter } from "../middleware/filter.js";
import { getS3Middleware } from "../middleware/s3client.js";
import getUploadMiddleware from "../middleware/upload.js";

const router = Router();

router
  .route("/")
  .post(getUploadMiddleware("uploads/syllabus", ["attachment"]), getS3Middleware(["attachment"]), addSyllabus)
  .get(reqFilter, getSyllabus)
  .put(getUploadMiddleware("uploads/syllabus", ["attachment"]), getS3Middleware(["attachment"]), updateSyllabus)
  .delete(deleteSyllabus);

router.route("/select").get(reqFilter, select);

export default router;
