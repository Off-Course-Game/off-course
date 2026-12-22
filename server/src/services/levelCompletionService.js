import {
    TOTAL_LEVELS,
    SHIP_STATE_LEVEL
} from "../config/gameConstants.js";

import {
    LEVEL_COMPLETION_RULES
} from "../config/levelCompletionRules.js";

import {
    validateStoredProgress
} from "../utils/progressValidators.js";

import {
    parseCompletionLevelId,
    validateLevelCompletionInput,
    validateCompletionRules
} from "../utils/levelCompletionValidators.js";

import { toGameProgressDTO } from "../utils/gameProgressDto.js";

export class LevelCompletionError extends Error {
    constructor(code, message, statusCode, details) {
        super(message);
        this.name = "LevelCompletionError";
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
    }
}

const fail = (code, message, status, details) => {
    throw new LevelCompletionError(
        code,
        message,
        status,
        details
    );
};

const invalidProgress = () =>
    fail(
        "PROGRESS_STATE_INVALID",
        "Progress is missing or inconsistent",
        409
    );

// Reuse the shared C03/C04 stored progress validator.
function assertConsistentProgress(progress) {
    if (!validateStoredProgress(progress)) {
        invalidProgress();
    }
}

function assertLevelAvailable(progress, levelId) {
    assertConsistentProgress(progress);

    if (progress.gameCompleted) {
        fail(
            "GAME_ALREADY_COMPLETED",
            "Game is already completed",
            409
        );
    }

    if (progress.completedLevels.includes(levelId)) {
        fail(
            "LEVEL_ALREADY_COMPLETED",
            "Level is already completed",
            409
        );
    }

    if (progress.currentLevel !== levelId) {
        fail(
            "LEVEL_LOCKED",
            "Level is locked",
            409
        );
    }
}

// Pure orchestration: dependency injection is for tests,
// not an HTTP input.
export function createLevelCompletionService({
    repository,
    rules = LEVEL_COMPLETION_RULES
}) {
    return async function completeLevel(
        userId,
        rawLevelId,
        input
    ) {
        // Identity must come from requireAuth.
        if (
            typeof userId !== "string" ||
            !/^[a-f\d]{24}$/i.test(userId)
        ) {
            fail(
                "UNAUTHORIZED",
                "Authentication is required",
                401
            );
        }

        const levelId = parseCompletionLevelId(rawLevelId);

        if (levelId === null) {
            fail(
                "LEVEL_NOT_FOUND",
                "Level does not exist",
                404
            );
        }

        const validation =
            validateLevelCompletionInput(levelId, input);

        if (!validation.isValid) {
            fail(
                "VALIDATION_ERROR",
                "Invalid request data",
                400,
                validation.errors
            );
        }

        const data = validation.data;

        const progress =
            await repository.findByUserId(userId);

        assertLevelAvailable(progress, levelId);

        const ruleValidation = validateCompletionRules(
            levelId,
            data.metrics,
            rules
        );

        if (!ruleValidation.configured) {
            fail(
                "SERVICE_UNAVAILABLE",
                "Level completion is temporarily unavailable",
                503
            );
        }

        if (ruleValidation.errors.length) {
            fail(
                "VALIDATION_ERROR",
                "Invalid request data",
                400,
                ruleValidation.errors
            );
        }

        const now = new Date();

        const result = {
            levelId,
            completedAt: now,
            metrics: data.metrics
        };

        const fields = {
            currentLevel: Math.min(
                levelId + 1,
                TOTAL_LEVELS
            ),
            gameCompleted: levelId === TOTAL_LEVELS,
            updatedAt: now
        };

        if (levelId === SHIP_STATE_LEVEL) {
            fields.shipState = data.shipState;
        }

        const candidate = {
            ...progress,
            ...fields,
            completedLevels: [
                ...progress.completedLevels,
                levelId
            ],
            levelResults: [
                ...progress.levelResults,
                result
            ]
        };

        assertConsistentProgress(candidate);

        // All changes are committed together.
        // The repository rechecks the snapshot atomically.
        const updated = await repository.commitCompletion({
            userId,
            levelId,
            progress,
            candidate,
            fields,
            result
        });

        if (!updated) {
            const latest =
                await repository.findByUserId(userId);

            assertLevelAvailable(latest, levelId);

            // No blind retry.
            fail(
                "SERVICE_UNAVAILABLE",
                "Could not confirm progress; please reload",
                503
            );
        }

        return toGameProgressDTO(updated);
    };
}