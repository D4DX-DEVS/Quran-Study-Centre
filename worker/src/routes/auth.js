import { Router } from "../http.js";
import {
  login,
  getMe,
  register,
  updatePassword,
  studentLogin,
  getStudentHome,
  changePin,
  resetPin,
  getMyMenu,
} from "../controllers/auth.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.post("/login", login);
router.post("/student-login", studentLogin);
router.post("/register", register);
router.post("/update-passoword", protect, updatePassword);
router.post("/change-pin", protect, changePin);
router.post("/reset-pin", protect, resetPin);

router.get("/get-me", protect, getMe);
router.get("/menu", protect, getMyMenu);
router.get("/student-home", protect, getStudentHome);

export default router;
