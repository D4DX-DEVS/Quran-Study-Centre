import { Router } from "../http.js";
// Controllers
import { createAppointment, getAppointment, updateAppointment, deleteAppointment, filterAppointment, activeAdmission } from "../controllers/appointment.js";
// Middleware
import { protect, authorize } from "../middleware/auth.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.route("/").post(protect, createAppointment).get(reqFilter, protect, getAppointment).put(updateAppointment).delete(deleteAppointment);

router.get("/filter", protect, filterAppointment);
router.route("/active").post(createAppointment).get(protect, reqFilter, activeAdmission).put(updateAppointment).delete(deleteAppointment);

export default router;
