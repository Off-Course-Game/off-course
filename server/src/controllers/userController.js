
import {
    updateCharacterName,
    completeTutorial,
    UserServiceError
} from "../services/userService.js";

function handleError(error, res, operation) {
    if (error instanceof UserServiceError) {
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

    console.error(`${operation} failed:`, {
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

export async function updateMyProfileController(req, res) {
    try {
        const user = await updateCharacterName(
            req.user.id,
            req.body
        );

        return res.status(200).json({
            success: true,
            data: { user }
        });

    } catch (error) {
        return handleError(error, res, "Profile update");
    }
}

export async function completeTutorialController(req, res) {
    try {
        const user = await completeTutorial(
            req.user.id,
            req.body
        );

        return res.status(200).json({
            success: true,
            data: { user }
        });

    } catch (error) {
        return handleError(error, res, "Tutorial completion");
    }
}
