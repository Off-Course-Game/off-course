
import { Router } from "express";

import {
    registerController,
    loginController
} from "../controllers/authController.js";

const router = Router();

// Register a new user.
router.post("/register", registerController);

// Login using username or email.
router.post("/login", loginController);

export default router;
