import { Router } from "../http.js";
import { getTemplates, getTemplateFile, replaceTemplateFile, restoreTemplateFile, updateHallTicketText, previewTemplate, uploadFile } from "../controllers/documentTemplates.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

// FR-10.1 — Hall Ticket & Exam Certificate designs. State Admin (role "Admin") only.
const adminOnly = [protect, authorize("Admin")];

router.get("/", ...adminOnly, getTemplates);
router.put("/hall-ticket/text", ...adminOnly, updateHallTicketText);
router.get("/:doc/preview", ...adminOnly, previewTemplate);
router.get("/:doc/:slot/file", ...adminOnly, getTemplateFile);
router.put("/:doc/:slot", ...adminOnly, uploadFile, replaceTemplateFile);
router.delete("/:doc/:slot", ...adminOnly, restoreTemplateFile);

export default router;
