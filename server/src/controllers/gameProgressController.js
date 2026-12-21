import {
    getUserProgress,
    getUserLevels,
    getUserSummary,
    ProgressServiceError
} from "../services/gameProgressService.js";

function handleProgressError(error, res, next) {
    if (error instanceof ProgressServiceError) {
        return res.status(error.statusCode).json({
            success: false,
            error: {
                code: error.code,
                message: error.message
            }
        });
    }

    return next(error);
}

export async function getProgressController(req, res, next) {
    try {
        const progress = await getUserProgress(req.user.id);

        return res.status(200).json({
            success: true,
            data: { progress }
        });
    } catch (error) {
        return handleProgressError(error, res, next);
    }
}

export async function getLevelsController(req, res, next) {
    try {
        const levels = await getUserLevels(req.user.id);

        return res.status(200).json({
            success: true,
            data: { levels }
        });
    } catch (error) {
        return handleProgressError(error, res, next);
    }
}

export async function getSummaryController(req, res, next) {
    try {
        const summary = await getUserSummary(req.user.id);

        return res.status(200).json({
            success: true,
            data: summary
        });
    } catch (error) {
        return handleProgressError(error, res, next);
    }
}
