import { Router } from "../http.js";
const router = Router();
// controllers
import {
  addUserType,
  select,
  updateUserType,
  deleteUserType,
  getUserType,
} from "../controllers/userType.js";
// middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

router
  .route("/")
  .post(addUserType)
  .get(reqFilter, getUserType)
  .put(updateUserType)
  .delete(deleteUserType);

router.route("/select").get(reqFilter, select);

router.get("/get-user-types", getUserType);

export default router;
