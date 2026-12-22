import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";

import {
    getProgressController,
    getLevelsController,
    getSummaryController
} from "../controllers/gameProgressController.js";

const router = Router();

// All progress read endpoints require authentication.
router.use(requireAuth);

router.get("/progress", getProgressController);
router.get("/levels", getLevelsController);
router.get("/summary", getSummaryController);

export default router;
