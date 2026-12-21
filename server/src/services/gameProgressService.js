
import GameProgress from "../models/GameProgress.js";
import {
    FIRST_LEVEL,
    TOTAL_LEVELS
} from "../config/gameConstants.js";

export class ProgressServiceError extends Error {
    constructor(code, message, statusCode) {
        super(message);
        this.name = "ProgressServiceError";
        this.code = code;
        this.statusCode = statusCode;
    }
}

function isValidDate(value) {
    return (
        value instanceof Date &&
        Number.isFinite(value.getTime())
    );
}

function invalidProgress(message) {
    return new ProgressServiceError(
        "PROGRESS_STATE_INVALID",
        message,
        409
    );
}

export async function getUserProgress(userId) {
    const progress = await GameProgress.findOne({ userId }).lean();

    if (!progress) {
        throw invalidProgress("Progress record was not found");
    }

    // Reuse the model's validation rules, including consistency checks.
    const progressDocument = GameProgress.hydrate(progress);

    try {
        await progressDocument.validate();
    } catch (error) {
        if (error.name === "ValidationError") {
            throw invalidProgress("Progress record is invalid");
        }

        throw error;
    }

    // Validate dates before converting them to ISO strings.
    if (
        !isValidDate(progress.updatedAt) ||
        !Array.isArray(progress.levelResults) ||
        progress.levelResults.some(
            result => !isValidDate(result.completedAt)
        )
    ) {
        throw invalidProgress("Progress record contains invalid dates or results");
    }

    return {
        currentLevel: progress.currentLevel,
        completedLevels: progress.completedLevels,
        shipState: progress.shipState
            ? {
                shipIntegrity: progress.shipState.shipIntegrity
            }
            : null,
        levelResults: progress.levelResults.map(result => ({
            levelId: result.levelId,
            completedAt: result.completedAt.toISOString(),
            metrics: result.metrics
        })),
        gameCompleted: progress.gameCompleted,
        updatedAt: progress.updatedAt.toISOString()
    };
}

const LEVEL_IDS = Array.from(
    { length: TOTAL_LEVELS },
    (_, index) => FIRST_LEVEL + index
);

export async function getUserLevels(userId) {
    const progress = await getUserProgress(userId);

    return LEVEL_IDS.map(levelId => {
        if (progress.completedLevels.includes(levelId)) {
            return {
                levelId,
                status: "COMPLETED"
            };
        }

        if (
            !progress.gameCompleted &&
            levelId === progress.currentLevel
        ) {
            return {
                levelId,
                status: "AVAILABLE"
            };
        }

        return {
            levelId,
            status: "LOCKED"
        };
    });
}

export async function getUserSummary(userId) {
    const progress = await getUserProgress(userId);

    return {
        gameCompleted: progress.gameCompleted,
        completedLevels: progress.completedLevels,
        levelResults: progress.levelResults
    };
}
