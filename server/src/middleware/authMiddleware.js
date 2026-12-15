
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import {
    SESSION_COOKIE_NAME,
    SESSION_DURATION_SECONDS,
    assertSessionConfiguration
} from "../utils/authSession.js";

import { toUserProfile } from "../utils/userProfile.js";

// Return a consistent authentication error.
function sendUnauthorized(res) {
    return res.status(401).json({
        success: false,
        error: {
            code: "UNAUTHORIZED",
            message: "Authentication is required"
        }
    });
}

// Protect routes using the JWT stored in the session cookie.
export async function requireAuth(req, res, next) {
    // 1. Read the JWT from the authentication cookie.
    const token = req.cookies?.[SESSION_COOKIE_NAME];

    if (typeof token !== "string" || !token) {
        return sendUnauthorized(res);
    }

    try {
        const secret = assertSessionConfiguration();

        // Verify signature, algorithm and expiration.
        const payload = jwt.verify(token, secret, {
            algorithms: ["HS256"]
        });

        // 4. Validate the required JWT claims.
        if (
            typeof payload !== "object" ||
            payload === null ||
            typeof payload.sub !== "string" ||
            !/^[a-f\d]{24}$/i.test(payload.sub) ||
            !Number.isInteger(payload.iat) ||
            !Number.isInteger(payload.exp) ||
            payload.exp - payload.iat !== SESSION_DURATION_SECONDS) {
            return sendUnauthorized(res);
        }

        // 5. Verify that the authenticated user still exists.
        const user = await User.findById(payload.sub)
            .select("username email characterName tutorialCompleted")
            .lean();

        if (!user) {
            return sendUnauthorized(res);
        }

        // 6. Attach the verified identity to the request.
        req.user = toUserProfile(user);

        // 7. Continue to the protected route.
        return next();

    } catch (error) {
        // Invalid, expired or otherwise unverifiable JWT.
        if (
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.TokenExpiredError ||
            error instanceof jwt.NotBeforeError
        ) {
            return sendUnauthorized(res);
        }

        // Database or unexpected server errors are not authentication failures.
        console.error("Authentication middleware failed:", {
            name: error.name,
            code: error.code
        });

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_ERROR",
                message: "An unexpected error occurred"
            }
        });
    }
}
