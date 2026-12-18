import { Router } from "../http.js";
import {
  addHallTicket,
  select,
  updateHallTicket,
  deleteHallTicket,
  getHallTicket,
  downloadHallTicket,
  generateAllHallTickets,
  printHallTicketSheet,
} from "../controllers/hallTicket.js";
// middleware
import { protect, authorize, optionalProtect } from "../middleware/auth.js";
import { requireFeature } from "../middleware/featureSwitch.js";
import { reqFilter } from "../middleware/filter.js";

const router = Router();

router.route("/").post(addHallTicket).get(reqFilter, getHallTicket).put(updateHallTicket).delete(deleteHallTicket);

router.route("/select").get(reqFilter, select);

router.get("/get-hall-ticket", getHallTicket);
// FR-05.2: public / student hall ticket download is refused while the Hall Ticket
// switch is OFF (signed-in staff on the Hall Ticket page are not limited).
router.post("/download", optionalProtect, requireFeature("hallTicket"), downloadHallTicket);
router.post("/generate-all", generateAllHallTickets);
router.post("/print-sheet", printHallTicketSheet);

export default router;
