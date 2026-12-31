
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    isNonNegativeInteger,
    isPercentage,
    isPositiveIntegrity,
    validateLevelMetrics,
    validateCompletedLevels,
    getProgressConsistencyErrors
} from "../src/utils/progressValidators.js";

// Basic value validations

test("isNonNegativeInteger accepts valid integers", () => {
    assert.equal(isNonNegativeInteger(5), true);
    assert.equal(isNonNegativeInteger(0), true);
    assert.equal(isNonNegativeInteger(-1), false);
    assert.equal(isNonNegativeInteger(2.5), false);
});

test("isPercentage accepts values between 0 and 100", () => {
    assert.equal(isPercentage(0), true);
    assert.equal(isPercentage(100), true);
    assert.equal(isPercentage(101), false);
    assert.equal(isPercentage(-1), false);
});

test("isPositiveIntegrity rejects zero and invalid values", () => {
    assert.equal(isPositiveIntegrity(85), true);
    assert.equal(isPositiveIntegrity(100), true);
    assert.equal(isPositiveIntegrity(0), false);
    assert.equal(isPositiveIntegrity(-1), false);
    assert.equal(isPositiveIntegrity(101), false);
});

// Level metrics validations

test("validateLevelMetrics accepts valid level 1 metrics", () => {
    assert.equal(
        validateLevelMetrics(1, { score: 100, stones: 3 }),
        true
    );
});

test("validateLevelMetrics rejects missing or extra fields", () => {
    assert.equal(
        validateLevelMetrics(1, { score: 100 }),
        false
    );

    assert.equal(
        validateLevelMetrics(1, {
            score: 100,
            stones: 3,
            extra: true
        }),
        false
    );
});

test("validateLevelMetrics rejects zero ship integrity in level 3", () => {
    assert.equal(
        validateLevelMetrics(3, { shipIntegrity: 85 }),
        true
    );

    assert.equal(
        validateLevelMetrics(3, { shipIntegrity: 0 }),
        false
    );
});

// Completed levels validations

test("validateCompletedLevels accepts sequential levels", () => {
    assert.equal(validateCompletedLevels([]), true);
    assert.equal(validateCompletedLevels([1, 2, 3]), true);
    assert.equal(validateCompletedLevels([1, 2, 3, 4, 5]), true);
});

test("validateCompletedLevels rejects skipped or repeated levels", () => {
    assert.equal(validateCompletedLevels([1, 3]), false);
    assert.equal(validateCompletedLevels([1, 2, 2]), false);
    assert.equal(validateCompletedLevels([1, 2, 3, 4, 5, 6]), false);
});

// Progress consistency validations

test("getProgressConsistencyErrors accepts initial progress", () => {
    const progress = {
        currentLevel: 1,
        completedLevels: [],
        levelResults: [],
        shipState: null,
        gameCompleted: false
    };

    assert.deepEqual(
        getProgressConsistencyErrors(progress),
        []
    );
});

test("getProgressConsistencyErrors rejects inconsistent current level", () => {
    const progress = {
        currentLevel: 3,
        completedLevels: [1],
        levelResults: [
            {
                levelId: 1,
                metrics: { score: 100, stones: 3 }
            }
        ],
        shipState: null,
        gameCompleted: false
    };

    const errors = getProgressConsistencyErrors(progress);

    assert.ok(errors.some(error => error.path === "currentLevel"));
});

test("getProgressConsistencyErrors checks ship state against level 2 result", () => {
    const progress = {
        currentLevel: 3,
        completedLevels: [1, 2],
        levelResults: [
            {
                levelId: 1,
                metrics: { score: 100, stones: 3 }
            },
            {
                levelId: 2,
                metrics: {
                    shipIntegrity: 85,
                    waterLevel: 20,
                    shipReady: true
                }
            }
        ],
        shipState: {
            shipIntegrity: 70
        },
        gameCompleted: false
    };

    const errors = getProgressConsistencyErrors(progress);

    assert.ok(errors.some(error => error.path === "shipState"));
});

// Shared fixtures (place below the imports)
const level1 = { levelId: 1, metrics: { score: 100, stones: 3 } };
const level2 = {
    levelId: 2,
    metrics: { shipIntegrity: 85, waterLevel: 20, shipReady: true }
};
const level3 = { levelId: 3, metrics: { shipIntegrity: 45 } };
const level4 = { levelId: 4, metrics: { mapCollected: true } };
const level5 = {
    levelId: 5,
    metrics: { puzzlesSolved: 4, puzzleProgress: 100, treasureReady: true }
};

const afterLevel2 = {
    currentLevel: 3,
    completedLevels: [1, 2],
    levelResults: [level1, level2],
    shipState: { shipIntegrity: 85 },
    gameCompleted: false
};

const finished = {
    currentLevel: 5,
    completedLevels: [1, 2, 3, 4, 5],
    levelResults: [level1, level2, level3, level4, level5],
    shipState: { shipIntegrity: 85 },
    gameCompleted: true
};

const paths = errors => errors.map(error => error.path);

// Invalid values
test("value helpers reject NaN, Infinity, strings and null", () => {
    for (const bad of [NaN, Infinity, "5", null, undefined]) {
        assert.equal(isNonNegativeInteger(bad), false);
        assert.equal(isPercentage(bad), false);
        assert.equal(isPositiveIntegrity(bad), false);
    }
});

test("isPositiveIntegrity accepts decimals", () => {
    assert.equal(isPositiveIntegrity(0.5), true);
});

// Metrics for every level
test("validateLevelMetrics accepts valid metrics for levels 2, 4 and 5", () => {
    assert.equal(validateLevelMetrics(2, level2.metrics), true);
    assert.equal(validateLevelMetrics(4, level4.metrics), true);
    assert.equal(validateLevelMetrics(5, level5.metrics), true);
});

test("validateLevelMetrics rejects invalid level 2, 4 and 5 values", () => {
    assert.equal(validateLevelMetrics(2, { ...level2.metrics, shipReady: false }), false);
    assert.equal(validateLevelMetrics(2, { ...level2.metrics, waterLevel: 101 }), false);
    assert.equal(validateLevelMetrics(2, { ...level2.metrics, shipIntegrity: 0 }), false);
    assert.equal(validateLevelMetrics(4, { mapCollected: false }), false);
    assert.equal(validateLevelMetrics(5, { ...level5.metrics, puzzleProgress: 99 }), false);
    assert.equal(validateLevelMetrics(5, { ...level5.metrics, treasureReady: false }), false);
});

test("validateLevelMetrics rejects wrong key names and wrong types", () => {
    // Same number of keys as expected, but one key is wrong
    assert.equal(validateLevelMetrics(1, { score: 1, extra: 3 }), false);
    assert.equal(validateLevelMetrics(1, { score: "100", stones: 3 }), false);
});

test("validateLevelMetrics rejects unknown levels and non-object metrics", () => {
    assert.equal(validateLevelMetrics(0, level1.metrics), false);
    assert.equal(validateLevelMetrics(6, level1.metrics), false);
    assert.equal(validateLevelMetrics(undefined, level1.metrics), false);
    assert.equal(validateLevelMetrics(1, null), false);
    assert.equal(validateLevelMetrics(1, []), false);
    assert.equal(validateLevelMetrics(1, "text"), false);
});

test("validateCompletedLevels rejects non-arrays", () => {
    assert.equal(validateCompletedLevels(null), false);
    assert.equal(validateCompletedLevels(undefined), false);
});

// Consistency: valid records
test("getProgressConsistencyErrors accepts valid mid-game and finished progress", () => {
    assert.deepEqual(getProgressConsistencyErrors(afterLevel2), []);
    assert.deepEqual(getProgressConsistencyErrors(finished), []);
});

// Consistency: each rule fails on its own
test("getProgressConsistencyErrors reports only the broken rule", () => {
    assert.deepEqual(
        paths(getProgressConsistencyErrors({ ...afterLevel2, gameCompleted: true })),
        ["gameCompleted"]
    );
    assert.deepEqual(
        paths(getProgressConsistencyErrors({ ...finished, gameCompleted: false })),
        ["gameCompleted"]
    );
    assert.deepEqual(
        paths(getProgressConsistencyErrors({ ...afterLevel2, levelResults: [level1] })),
        ["levelResults"]
    );
    assert.deepEqual(
        paths(getProgressConsistencyErrors({ ...afterLevel2, completedLevels: [1, 3] })),
        ["completedLevels"]
    );
    assert.deepEqual(
        paths(getProgressConsistencyErrors({
            currentLevel: 2,
            completedLevels: [1],
            levelResults: [level1],
            shipState: { shipIntegrity: 85 },
            gameCompleted: false
        })),
        ["shipState"]
    );
});

test("getProgressConsistencyErrors requires shipState after level 2", () => {
    const errors = getProgressConsistencyErrors({ ...afterLevel2, shipState: null });
    assert.ok(paths(errors).includes("shipState"));
});

test("validateLevelMetrics rejects invalid level identifiers", () => {
    for (const levelId of ["constructor", "__proto__", "1", 1.5]) {
        assert.equal(
            validateLevelMetrics(levelId, {}),
            false
        );
    }

    assert.equal(
        validateLevelMetrics("1", { score: 100, stones: 3 }),
        false
    );
});

test("validateCompletedLevels rejects sparse arrays", () => {
    assert.equal(
        validateCompletedLevels(new Array(3)),
        false
    );

    assert.equal(
        validateCompletedLevels([1, , 3]),
        false
    );
});

test("getProgressConsistencyErrors rejects sparse level results", () => {
    const progress = {
        currentLevel: 2,
        completedLevels: [1],
        levelResults: new Array(1),
        shipState: null,
        gameCompleted: false
    };

    const errors = getProgressConsistencyErrors(progress);

    assert.deepEqual(
        paths(errors),
        ["levelResults"]
    );
});

test("Level 5 supports current and historical result formats", () => {
    assert.equal(
        validateLevelMetrics(5, {
            objectiveCompleted: true
        }),
        true
    );

    assert.equal(
        validateLevelMetrics(5, {
            objectiveCompleted: false
        }),
        false
    );

    assert.equal(
        validateLevelMetrics(5, {
            puzzlesSolved: 4,
            puzzleProgress: 100,
            treasureReady: true
        }),
        true
    );

    assert.equal(
        validateLevelMetrics(5, {
            objectiveCompleted: true,
            puzzlesSolved: 4
        }),
        false
    );
});
