import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { completeLevelController } from "../controllers/levelCompletionController.js";

const router = Router();

// CSRF and cookie parsing are already configured globally in app.js by D03.
router.post("/levels/:id/complete", requireAuth, completeLevelController);

export default router;
