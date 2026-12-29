import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
    registerController,
    loginController,
    logoutController,
    getMeController
} from "../controllers/authController.js";

import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// D09: block an IP after 10 failed attempts within 15 minutes.
const createAuthLimiter = () => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({
        success: false,
        error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many attempts, please try again later"
        }
    })
});

// Register a new user.
router.post("/register", createAuthLimiter(), registerController);

// Login using username or email.
router.post("/login", createAuthLimiter(), loginController);

// Logout and clear the session cookie.
router.post("/logout", logoutController);

// Get the authenticated user's profile.
router.get("/me", requireAuth, getMeController);

export default router;
