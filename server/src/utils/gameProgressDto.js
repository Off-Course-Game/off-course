import { validateLevelMetrics } from "./progressValidators.js";

// Proposed shared serializer for C03/C04. Never return a Mongo document directly.
// Accepts a valid lean object or a Mongoose document.
export function toGameProgressDTO(progress) {
    if (!progress || typeof progress !== "object") throw new TypeError("Progress is required");
    return {
        currentLevel: progress.currentLevel,
        completedLevels: Array.from(progress.completedLevels),
        shipState: progress.shipState == null ? null : {
            shipIntegrity: progress.shipState.shipIntegrity
        },
        levelResults: Array.from(progress.levelResults, result => {
            if (!validateLevelMetrics(result.levelId, result.metrics)) {
                throw new TypeError("Invalid stored metrics");
            }
            return {
                levelId: result.levelId,
                completedAt: new Date(result.completedAt).toISOString(),
                metrics: { ...result.metrics }
            };
        }),
        gameCompleted: progress.gameCompleted,
        updatedAt: new Date(progress.updatedAt).toISOString()
    };
}
