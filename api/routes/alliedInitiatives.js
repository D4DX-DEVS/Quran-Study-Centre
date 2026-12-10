const router = require("express").Router();
const { getAlliedInitiatives, updateAlliedInitiative } = require("../controllers/alliedInitiatives");
const { protect, authorize } = require("../middleware/auth");

// FR-09: anyone can read; only the State Admin (role "Admin") can change them.
router.get("/", getAlliedInitiatives);
router.put("/:key", protect, authorize("Admin"), updateAlliedInitiative);

module.exports = router;
