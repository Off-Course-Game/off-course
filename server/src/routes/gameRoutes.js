import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
    getProgressController,
    getLevelsController,
    getSummaryController
} from "../controllers/gameController.js";

const router = Router();

router.get(
    "/progress",
    requireAuth,
    getProgressController
);

router.get(
    "/levels",
    requireAuth,
    getLevelsController
);

router.get(
    "/summary",
    requireAuth,
    getSummaryController
);

export default router;
