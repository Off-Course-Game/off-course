import { createLevelCompletionService, LevelCompletionError } from "../services/levelCompletionService.js";
import { createLevelCompletionRepository } from "../services/levelCompletionRepository.js";
import GameProgress from "../models/GameProgress.js";

const completeLevel = createLevelCompletionService({
    repository: createLevelCompletionRepository(GameProgress)
});

export async function completeLevelController(req, res, next) {
    try {
        const progress = await completeLevel(req.user?.id, req.params.id, req.body);
        return res.status(200).json({ success: true, data: { progress } });
    } catch (error) {
        if (error instanceof LevelCompletionError) {
            const responseError = { code: error.code, message: error.message };
            if (error.details) responseError.details = error.details;
            return res.status(error.statusCode).json({ success: false, error: responseError });
        }
        // D03 owns the central error handler. Do not expose database error details.
        console.error("Level completion failed:", { name: error?.name, code: error?.code });
        return next(error);
    }
}
