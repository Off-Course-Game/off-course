
import {
    FIRST_LEVEL,
    TOTAL_LEVELS,
    SHIP_REPAIR_LEVEL,
    MIN_PERCENTAGE,
    MAX_PERCENTAGE,
    MIN_SHIP_INTEGRITY,
    MAX_SHIP_INTEGRITY
} from "../config/gameConstants.js";

export function isNonNegativeInteger(value) {
    return Number.isInteger(value) && value >= 0;
}

export function isPercentage(value) {
    return Number.isFinite(value) &&
        value >= MIN_PERCENTAGE &&
        value <= MAX_PERCENTAGE;
}

export function isPositiveIntegrity(value) {
    return Number.isFinite(value) &&
        value > MIN_SHIP_INTEGRITY &&
        value <= MAX_SHIP_INTEGRITY;
}

const metricRules = {
    1: {
        score: isNonNegativeInteger,
        stones: isNonNegativeInteger
    },

    [SHIP_REPAIR_LEVEL]: {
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
        puzzlesSolved: isNonNegativeInteger,
        puzzleProgress: value => value === MAX_PERCENTAGE,
        treasureReady: value => value === true
    }
};

export function validateMetrics(levelId, metrics) {
    const rules = metricRules[levelId];

    if (
        !rules ||
        !metrics ||
        typeof metrics !== "object" ||
        Array.isArray(metrics)
    ) {
        return false;
    }

    const expectedKeys = Object.keys(rules);
    const actualKeys = Object.keys(metrics);

    return actualKeys.length === expectedKeys.length &&
        expectedKeys.every(key =>
            Object.hasOwn(metrics, key) &&
            rules[key](metrics[key])
        );
}

export function validateCompletedLevels(levels) {
    if (
        !Array.isArray(levels) ||
        levels.length > TOTAL_LEVELS
    ) {
        return false;
    }

    for (let i = 0; i < levels.length; i++) {
        if (levels[i] !== FIRST_LEVEL + i) {
            return false;
        }
    }

    return true;
}

export function validateProgressConsistency(progress) {
    const errors = [];

    const {
        currentLevel,
        completedLevels,
        gameCompleted,
        levelResults,
        shipState
    } = progress;

    if (!validateCompletedLevels(completedLevels)) {
        errors.push({
            path: "completedLevels",
            message: "Completed levels must be sequential and unique"
        });

        return errors;
    }

    const expectedLevel = Math.min(
        FIRST_LEVEL + completedLevels.length,
        TOTAL_LEVELS
    );

    if (currentLevel !== expectedLevel) {
        errors.push({
            path: "currentLevel",
            message: "Current level does not match completed levels"
        });
    }

    const expectedGameCompleted =
        completedLevels.length === TOTAL_LEVELS;

    if (gameCompleted !== expectedGameCompleted) {
        errors.push({
            path: "gameCompleted",
            message: "Invalid game completion status"
        });
    }

    const validResults =
        Array.isArray(levelResults) &&
        levelResults.length === completedLevels.length &&
        levelResults.every((result, index) =>
            result &&
            result.levelId === completedLevels[index]
        );

    if (!validResults) {
        errors.push({
            path: "levelResults",
            message: "Level results must match completed levels"
        });
    }

    const repairCompleted =
        completedLevels.includes(SHIP_REPAIR_LEVEL);

    if (repairCompleted) {
        const repairResult = Array.isArray(levelResults)
            ? levelResults.find(
                result => result?.levelId === SHIP_REPAIR_LEVEL
            )
            : undefined;

        if (
            !shipState ||
            typeof shipState !== "object" ||
            Array.isArray(shipState) ||
            Object.keys(shipState).length !== 1 ||
            !Object.hasOwn(shipState, "shipIntegrity") ||
            !isPositiveIntegrity(shipState.shipIntegrity) ||
            shipState.shipIntegrity !==
                repairResult?.metrics?.shipIntegrity
        ) {
            errors.push({
                path: "shipState",
                message: "Ship state must match the ship repair result"
            });
        }
    } else if (shipState !== null) {
        errors.push({
            path: "shipState",
            message: "Ship state must be null before ship repair completion"
        });
    }

    return errors;
}
