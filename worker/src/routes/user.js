import { Router } from "../http.js";
const router = Router();
// controllers
import {
  addUser,
  updateUser,
  deleteUser,
  getUser,
  select,
  addFranchiseAdmin,
  getFranchiseAdmin,
  addEventAdmin,
  getEventAdmin,
  getDistrictAdmin,
  addDistrictAdmin,
  updateDistrictAdmin,
} from "../controllers/user.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";
import { getS3Middleware } from "../middleware/s3client.js";
import getUploadMiddleware from "../middleware/upload.js";

router
  .route("/")
  .post(addUser)
  .get(reqFilter, protect, getUser)
  .put(updateUser)
  .delete(deleteUser);

router
  .route("/franchiseAdmin")
  .post(
    getUploadMiddleware("uploads/franchiseAdmin", ["image"]),
    getS3Middleware(["image"]),
    addFranchiseAdmin
  )
  .get(reqFilter, getFranchiseAdmin)
  .put(
    getUploadMiddleware("uploads/franchiseAdmin", ["image"]),
    getS3Middleware(["image"]),
    updateUser
  )
  .delete(deleteUser);

router
  .route("/eventAdmin")
  .post(
    protect,
    getUploadMiddleware("uploads/eventAdmin", ["image"]),
    getS3Middleware(["image"]),
    addEventAdmin
  )
  .get(protect, reqFilter, getEventAdmin)
  .put(
    protect,
    getUploadMiddleware("uploads/eventAdmin", ["image"]),
    getS3Middleware(["image"]),
    updateUser
  )
  .delete(deleteUser);

router
  .route("/districtAdmin")
  .post(addDistrictAdmin)
  .get(reqFilter, getDistrictAdmin)
  // Editing a District Admin (Email, District, optional new password): State Admin only.
  .put(protect, authorize("Admin"), updateDistrictAdmin)
  .delete(protect, deleteUser);

router.get("/select", reqFilter, select);
export default router;
