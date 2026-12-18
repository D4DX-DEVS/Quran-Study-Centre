import { Router } from "../http.js";
import { getLatestVideos } from "../controllers/youtubeVideos.js";

const router = Router();

router.get("/", getLatestVideos);

export default router;
