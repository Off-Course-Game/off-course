import {
    registerUser,
    verifyLoginCredentials,
    AuthServiceError
} from "../services/authService.js";

import {
    assertSessionConfiguration,
    createSessionToken,
    setSessionCookie,
    clearSessionCookie
} from "../utils/authSession.js";

// Handle registration requests.
export async function registerController(req, res) {
    try {
        assertSessionConfiguration();

        // 1. Register the user.
        const user = await registerUser(req.body);

        // 2. Create authentication token.
        const token = createSessionToken(user.id);

        // 3. Set the authentication cookie.
        setSessionCookie(res, token);

        // 4. Return the safe user profile.
        return res.status(201).json({
            success: true,
            data: {
                user
            }
        });

    } catch (error) {

        // Handle expected authentication errors.
        if (error instanceof AuthServiceError) {
            const responseError = {
                code: error.code,
                message: error.message
            };

            if (error.details) {
                responseError.details = error.details;
            }

            return res.status(error.statusCode).json({
                success: false,
                error: responseError
            });
        }

        // Never expose internal server errors.
        console.error("Registration failed:", {
            name: error.name,
            code: error.code
        });

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "An unexpected error occurred"
            }
        });
    }
}


export async function loginController(req, res) {
    try {
        assertSessionConfiguration();

        // 1. Verify login credentials.
        const user = await verifyLoginCredentials(req.body);

        // 2. Create authentication token.
        const token = createSessionToken(user.id);

        // 3. Set authentication cookie.
        setSessionCookie(res, token);

        // 4. Return safe user profile.
        return res.status(200).json({
            success: true,
            data: {
                user
            }
        });

    } catch (error) {

        // Handle expected authentication errors.
        if (error instanceof AuthServiceError) {
            const responseError = {
                code: error.code,
                message: error.message
            };

            if (error.details) {
                responseError.details = error.details;
            }

            return res.status(error.statusCode).json({
                success: false,
                error: responseError
            });
        }

        // Never expose internal errors.
        console.error("Login failed:", {
            name: error.name,
            code: error.code
        });

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "An unexpected error occurred"
            }
        });
    }
}

// Return the authenticated user's profile.
export function getMeController(req, res) {
    return res.status(200).json({
        success: true,
        data: {
            user: req.user
        }
    });
}

export function logoutController(req, res) {
    clearSessionCookie(res);

    return res.status(200).json({
        success: true,
        data: {}
    });
}
