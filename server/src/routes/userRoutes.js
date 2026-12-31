
import { Router } from "express";

import { requireAuth } from "../middleware/authMiddleware.js";

import {
    updateMyProfileController,
    completeTutorialController
} from "../controllers/userController.js";

const router = Router();

// Update the authenticated user's character name.
router.patch("/me", requireAuth, updateMyProfileController);

// Mark the authenticated user's tutorial as completed.
router.patch("/me/tutorial", requireAuth, completeTutorialController);

export default router;
