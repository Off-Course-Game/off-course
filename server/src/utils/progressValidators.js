import {
    FIRST_LEVEL,
    TOTAL_LEVELS,
    SHIP_STATE_LEVEL
} from "../config/gameConstants.js";

export function isNonNegativeInteger(value) {
    return Number.isInteger(value) && value >= 0;
}

export function isPercentage(value) {
    return Number.isFinite(value) && value >= 0 && value <= 100;
}

export function isPositiveIntegrity(value) {
    return Number.isFinite(value) && value > 0 && value <= 100;
}

export function validateLevelMetrics(levelId, metrics) {
    if (
        !Number.isInteger(levelId) ||
        levelId < FIRST_LEVEL ||
        levelId > TOTAL_LEVELS
    ) {
        return false;
    }

    if (
        !metrics ||
        typeof metrics !== "object" ||
        Array.isArray(metrics)
    ) {
        return false;
    }

    const rules = {
        1: {
            score: isNonNegativeInteger,
            stones: isNonNegativeInteger
        },

        2: {
            shipIntegrity: isPositiveIntegrity,
            waterLevel: isPercentage,
            shipReady: value => value === true
        },

        3: {
            shipIntegrity: isPositiveIntegrity
        },

        4: {
            mapCollected: value => value === true
        },

        5: {
            objectiveCompleted: value => value === true
        }
    };

    // Support historical Level 5 results saved
    // before the MVP completion contract was updated.
    const legacyLevel5Rules = {
        puzzlesSolved: isNonNegativeInteger,
        puzzleProgress: value => value === 100,
        treasureReady: value => value === true
    };

    const levelRules =
        levelId === TOTAL_LEVELS &&
            !Object.hasOwn(metrics, "objectiveCompleted")
            ? legacyLevel5Rules
            : rules[levelId];

    if (!levelRules) {
        return false;
    }

    const expectedKeys = Object.keys(levelRules);
    const actualKeys = Object.keys(metrics);

    if (actualKeys.length !== expectedKeys.length) {
        return false;
    }

    return expectedKeys.every(
        key =>
            Object.hasOwn(metrics, key) &&
            levelRules[key](metrics[key])
    );
}

export function validateCompletedLevels(levels) {
    return (
        Array.isArray(levels) &&
        levels.length <= TOTAL_LEVELS &&
        Array.from(levels).every(
            (level, index) => level === index + 1
        )
    );
}

export function getProgressConsistencyErrors(progress) {
    const errors = [];

    const completed = progress.completedLevels;
    const results = progress.levelResults;

    if (!validateCompletedLevels(completed)) {
        errors.push({
            path: "completedLevels",
            message: "Completed levels must be sequential and unique"
        });

        return errors;
    }

    const expectedLevel = Math.min(
        completed.length + 1,
        TOTAL_LEVELS
    );

    if (progress.currentLevel !== expectedLevel) {
        errors.push({
            path: "currentLevel",
            message: "Current level does not match completed levels"
        });
    }

    const expectedGameCompleted =
        completed.length === TOTAL_LEVELS;

    if (progress.gameCompleted !== expectedGameCompleted) {
        errors.push({
            path: "gameCompleted",
            message: "Game completion status does not match completed levels"
        });
    }

    const validResults =
        Array.isArray(results) &&
        results.length === completed.length &&
        Array.from(results).every(
            (result, index) =>
                result && result.levelId === completed[index]
        );

    if (!validResults) {
        errors.push({
            path: "levelResults",
            message: "Level results must match completed levels"
        });
    }

    const shipLevelCompleted =
        completed.includes(SHIP_STATE_LEVEL);

    if (shipLevelCompleted !== (progress.shipState != null)) {
        errors.push({
            path: "shipState",
            message: "Ship state must exist after level 2 completion"
        });
    }

    if (shipLevelCompleted && validResults) {
        const repairResult = results.find(
            result => result.levelId === SHIP_STATE_LEVEL
        );

        const savedIntegrity =
            progress.shipState?.shipIntegrity;

        if (
            !isPositiveIntegrity(savedIntegrity) ||
            savedIntegrity !== repairResult?.metrics?.shipIntegrity
        ) {
            errors.push({
                path: "shipState",
                message: "Ship integrity must match the level 2 result"
            });
        }
    }

    return errors;
}

function isValidDate(value) {
    return (
        value instanceof Date &&
        Number.isFinite(value.getTime())
    );
}

// Validate stored progress without Mongoose casting or defaults.
// Shared by C03 read APIs and C04 level completion.
export function validateStoredProgress(progress) {
    if (
        !progress ||
        typeof progress !== "object" ||
        Array.isArray(progress) ||
        !isValidDate(progress.updatedAt)
    ) {
        return false;
    }

    if (getProgressConsistencyErrors(progress).length !== 0) {
        return false;
    }

    if (progress.shipState !== null) {
        if (
            !progress.shipState ||
            typeof progress.shipState !== "object" ||
            Array.isArray(progress.shipState) ||
            Object.keys(progress.shipState).some(
                key => !["shipIntegrity", "_id"].includes(key)
            )
        ) {
            return false;
        }
    }

    return progress.levelResults.every(
        result =>
            isValidDate(result.completedAt) &&
            validateLevelMetrics(
                result.levelId,
                result.metrics
            )
    );
}