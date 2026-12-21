import GameProgress from "../models/GameProgress.js";

import {
    FIRST_LEVEL,
    TOTAL_LEVELS
} from "../config/gameConstants.js";

import { toGameProgressDTO } from "../utils/gameProgressDto.js";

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

function isValidDate(value) {
    return (
        value instanceof Date &&
        Number.isFinite(value.getTime())
    );
}

export async function getUserProgress(userId) {
    // Retrieve the actual Mongoose document.
    const progress = await GameProgress.findOne({ userId });

    if (!progress) {
        throw invalidProgress("Progress record was not found");
    }

    // Reuse the model's existing validation rules.
    try {
        await progress.validate();
    } catch (error) {
        if (error.name === "ValidationError") {
            throw invalidProgress("Progress record is invalid");
        }

        throw error;
    }

    // Validate dates before DTO serialization.
    if (
        !isValidDate(progress.updatedAt) ||
        !Array.isArray(progress.levelResults) ||
        progress.levelResults.some(
            result => !isValidDate(result.completedAt)
        )
    ) {
        throw invalidProgress(
            "Progress record contains invalid dates or results"
        );
    }

    // Use the shared C03/C04 DTO.
    try {
        return toGameProgressDTO(progress);
    } catch (error) {
        if (error instanceof TypeError) {
            throw invalidProgress("Progress record is invalid");
        }

        throw error;
    }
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
