const router = require("express").Router();
// controllers
const {
  addHallTicket,
  select,
  updateHallTicket,
  deleteHallTicket,
  getHallTicket,
  downloadHallTicket,
  generateAllHallTickets,
  printHallTicketSheet,
} = require("../controllers/hallTicket");
// middleware
const { protect, authorize, optionalProtect } = require("../middleware/auth");
const { requireFeature } = require("../middleware/featureSwitch");
const { reqFilter } = require("../middleware/filter");

router.route("/").post(addHallTicket).get(reqFilter, getHallTicket).put(updateHallTicket).delete(deleteHallTicket);

router.route("/select").get(reqFilter, select);

router.get("/get-hall-ticket", getHallTicket);
// FR-05.2: public / student hall ticket download is refused while the Hall Ticket
// switch is OFF (signed-in staff on the Hall Ticket page are not limited).
router.post("/download", optionalProtect, requireFeature("hallTicket"), downloadHallTicket);
router.post("/generate-all", generateAllHallTickets);
router.post("/print-sheet", printHallTicketSheet);

module.exports = router;
