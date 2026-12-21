import {
    getUserProgress,
    getUserLevels,
    getUserSummary,
    ProgressServiceError
} from "../services/gameProgressService.js";

export async function getProgressController(req, res) {
    try {
        const progress = await getUserProgress(req.user.id);

        return res.status(200).json({
            success: true,
            data: { progress }
        });

    } catch (error) {
        if (error instanceof ProgressServiceError) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error("Get progress failed:", {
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

export async function getLevelsController(req, res) {
    try {
        const levels = await getUserLevels(req.user.id);

        return res.status(200).json({
            success: true,
            data: { levels }
        });

    } catch (error) {
        if (error instanceof ProgressServiceError) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error("Get levels failed:", {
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

export async function getSummaryController(req, res) {
    try {
        const summary = await getUserSummary(req.user.id);

        return res.status(200).json({
            success: true,
            data: summary
        });

    } catch (error) {
        if (error instanceof ProgressServiceError) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error("Get summary failed:", {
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
