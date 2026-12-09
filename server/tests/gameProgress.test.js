
import { test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import GameProgress from "../src/models/GameProgress.js";

// Creates a valid initial progress document
function createInitialProgress(overrides = {}) {
  return new GameProgress({
    userId: new mongoose.Types.ObjectId(),
    ...overrides
  });
}

// Verifies that validation fails for the expected field
async function assertValidationError(progress, expectedPath) {
  await assert.rejects(
    progress.validate(),
    error => {
      assert.equal(error.name, "ValidationError");

      assert.ok(
        Object.hasOwn(error.errors, expectedPath),
        `Expected validation error for "${expectedPath}", ` +
        `but received: ${Object.keys(error.errors).join(", ")}`
      );

      return true;
    }
  );
}

// Valid metrics for each level
const level1 = {
  levelId: 1,
  metrics: {
    score: 100,
    stones: 3
  }
};

const level2 = {
  levelId: 2,
  metrics: {
    shipIntegrity: 85,
    waterLevel: 20,
    shipReady: true
  }
};

const level3 = {
  levelId: 3,
  metrics: {
    shipIntegrity: 70
  }
};

// Test 1: Default values
test("GameProgress creates a document with correct default values", async () => {
  const progress = createInitialProgress();

  assert.equal(progress.currentLevel, 1);
  assert.deepEqual(progress.completedLevels, []);
  assert.deepEqual(progress.levelResults, []);
  assert.equal(progress.shipState, null);
  assert.equal(progress.gameCompleted, false);

  await assert.doesNotReject(progress.validate());
});

// Test 2: Missing userId
test("GameProgress rejects a document without userId", async () => {
  const progress = new GameProgress();

  await assertValidationError(progress, "userId");
});

// Test 3: Valid progress after level 1
test("GameProgress accepts valid progress after level 1", async () => {
  const progress = createInitialProgress({
    currentLevel: 2,
    completedLevels: [1],
    levelResults: [level1]
  });

  await assert.doesNotReject(progress.validate());
});

// Test 4: Valid progress after level 2
test("GameProgress accepts valid progress after level 2", async () => {
  const progress = createInitialProgress({
    currentLevel: 3,
    completedLevels: [1, 2],
    levelResults: [level1, level2],
    shipState: {
      shipIntegrity: 85
    }
  });

  await assert.doesNotReject(progress.validate());
});

// Test 5: Rejects invalid currentLevel
test("GameProgress rejects an inconsistent currentLevel", async () => {
  const progress = createInitialProgress({
    currentLevel: 4,
    completedLevels: [1],
    levelResults: [level1]
  });

  await assertValidationError(progress, "currentLevel");
});

// Test 6: Rejects skipped completed levels
test("GameProgress rejects non-sequential completedLevels", async () => {
  const progress = createInitialProgress({
    currentLevel: 3,
    completedLevels: [1, 3],
    levelResults: [
      level1,
      {
        levelId: 3,
        metrics: level3.metrics
      }
    ]
  });

  await assertValidationError(progress, "completedLevels");
});

// Test 7: Rejects invalid ship integrity
test("GameProgress rejects invalid ship integrity", async () => {
  const progress = createInitialProgress({
    currentLevel: 3,
    completedLevels: [1, 2],
    levelResults: [level1, level2],
    shipState: {
      shipIntegrity: 0
    }
  });

  await assertValidationError(progress, "shipState");
});

// Test 8: Rejects ship state that does not match level 2 result
test("GameProgress rejects mismatched ship state", async () => {
  const progress = createInitialProgress({
    currentLevel: 3,
    completedLevels: [1, 2],
    levelResults: [level1, level2],
    shipState: {
      shipIntegrity: 70
    }
  });

  await assertValidationError(progress, "shipState");
});

// Test 9: Rejects ship state before level 2
test("GameProgress rejects ship state before level 2 completion", async () => {
  const progress = createInitialProgress({
    currentLevel: 2,
    completedLevels: [1],
    levelResults: [level1],
    shipState: {
      shipIntegrity: 85
    }
  });

  await assertValidationError(progress, "shipState");
});

// Test 10: Rejects invalid metrics
test("GameProgress rejects invalid level metrics", async () => {
  const progress = createInitialProgress({
    currentLevel: 2,
    completedLevels: [1],
    levelResults: [
      {
        levelId: 1,
        metrics: {
          score: -10,
          stones: 3
        }
      }
    ]
  });

  await assertValidationError(progress, "levelResults.0.metrics");
});

// Test 11: Rejects mismatched level results
test("GameProgress rejects results that do not match completed levels", async () => {
  const progress = createInitialProgress({
    currentLevel: 3,
    completedLevels: [1, 2],
    levelResults: [level1, level3],
    shipState: {
      shipIntegrity: 85
    }
  });

  await assertValidationError(progress, "levelResults");
});

// Test 12: Rejects incorrect game completion status
test("GameProgress rejects incorrect gameCompleted status", async () => {
  const progress = createInitialProgress({
    currentLevel: 3,
    completedLevels: [1, 2],
    levelResults: [level1, level2],
    shipState: {
      shipIntegrity: 85
    },
    gameCompleted: true
  });

  await assertValidationError(progress, "gameCompleted");
});

// Test 13: Rejects unknown fields
test("GameProgress rejects unknown fields", () => {
  assert.throws(
    () => {
      createInitialProgress({
        unexpectedField: true
      });
    },
    {
      name: "StrictModeError",
      path: "unexpectedField"
    }
  );
});

// Test 14: Accepts completed game
test("GameProgress accepts a fully completed game", async () => {
  const progress = createInitialProgress({
    currentLevel: 5,
    completedLevels: [1, 2, 3, 4, 5],
    levelResults: [
      level1,
      level2,
      level3,
      {
        levelId: 4,
        metrics: {
          mapCollected: true
        }
      },
      {
        levelId: 5,
        metrics: {
          puzzlesSolved: 4,
          puzzleProgress: 100,
          treasureReady: true
        }
      }
    ],
    shipState: {
      shipIntegrity: 85
    },
    gameCompleted: true
  });

  await assert.doesNotReject(progress.validate());
});
