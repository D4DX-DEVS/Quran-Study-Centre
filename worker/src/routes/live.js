import { Router } from "../http.js";
import { getLiveVersion } from "../utils/liveVersion.js";

const router = Router();

// FR-05.1: GET /api/v1/live/version → { success, settings, menu }
// Public and tiny: open pages (signed in or not) poll it and reload their menu
// or settings only when a fingerprint changes. It reveals no data.
router.get("/version", async (req, res) => {
  try {
    const version = await getLiveVersion();
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ success: true, ...version });
  } catch (error) {
    res.status(503).json({ success: false, message: "Live version is not available right now." });
  }
});

export default router;
