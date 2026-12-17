const router = require("express").Router();
// controllers
const { addExamType, select, updateExamType, deleteExamType, getExamType } = require("../controllers/examType");
// middleware
const { protect, authorize } = require("../middleware/auth");
const { reqFilter } = require("../middleware/filter");

// Adding / editing an exam needs a signed-in admin (they were open to anyone).
router.route("/").post(protect, addExamType).get(reqFilter, getExamType).put(protect, updateExamType).delete(deleteExamType);

router.route("/select").get(reqFilter, select);

module.exports = router;
