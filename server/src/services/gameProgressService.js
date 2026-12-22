import GameProgress from "../models/GameProgress.js";

import {
    FIRST_LEVEL,
    TOTAL_LEVELS
} from "../config/gameConstants.js";

import { toGameProgressDTO } from "../utils/gameProgressDto.js";
import { validateStoredProgress } from "../utils/progressValidators.js";

export class ProgressServiceError extends Error {
    constructor(code, message, statusCode) {
        super(message);
        this.name = "ProgressServiceError";
        this.code = code;
        this.statusCode = statusCode;
    }
}

function invalidProgress(message) {
    return new ProgressServiceError(
        "PROGRESS_STATE_INVALID",
        message,
        409
    );
}

export async function getUserProgress(userId) {
    // Read stored data without Mongoose casting or defaults.
    const progress = await GameProgress.findOne({ userId }).lean();

    if (!progress) {
        throw invalidProgress("Progress record was not found");
    }

    // Apply the same stored progress validation as C04.
    if (!validateStoredProgress(progress)) {
        throw invalidProgress("Progress record is invalid");
    }

    return toGameProgressDTO(progress);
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