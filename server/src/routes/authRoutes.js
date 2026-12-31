
import { Router } from "express";

import {
    registerController,
    loginController,
    logoutController,
    getMeController
} from "../controllers/authController.js";

import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Register a new user.
router.post("/register", registerController);

// Login using username or email.
router.post("/login", loginController);

// Logout and clear the session cookie.
router.post("/logout", logoutController);

// Get the authenticated user's profile.
router.get("/me", requireAuth, getMeController);

export default router;
