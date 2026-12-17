const router = require("express").Router();
const { getTemplates, getTemplateFile, replaceTemplateFile, restoreTemplateFile, updateHallTicketText, previewTemplate, uploadFile } = require("../controllers/documentTemplates");
const { protect, authorize } = require("../middleware/auth");

// FR-10.1 — Hall Ticket & Exam Certificate designs. State Admin (role "Admin") only.
const adminOnly = [protect, authorize("Admin")];

router.get("/", ...adminOnly, getTemplates);
router.put("/hall-ticket/text", ...adminOnly, updateHallTicketText);
router.get("/:doc/preview", ...adminOnly, previewTemplate);
router.get("/:doc/:slot/file", ...adminOnly, getTemplateFile);
router.put("/:doc/:slot", ...adminOnly, uploadFile, replaceTemplateFile);
router.delete("/:doc/:slot", ...adminOnly, restoreTemplateFile);

module.exports = router;
