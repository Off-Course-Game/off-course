import { test } from "node:test";
import assert from "node:assert/strict";

import GameProgress from "../src/models/GameProgress.js";
import {
    getUserProgress,
    ProgressServiceError
} from "../src/services/gameProgressService.js";

const userId = "507f1f77bcf86cd799439011";

function createInitialProgress() {
    return {
        _id: "507f1f77bcf86cd799439012",
        userId,
        currentLevel: 1,
        completedLevels: [],
        shipState: null,
        levelResults: [],
        gameCompleted: false,
        updatedAt: new Date("2026-12-17T08:00:00.000Z")
    };
}

async function mockProgressQuery(t, implementation) {
    t.mock.method(GameProgress, "findOne", () => ({
        lean: implementation
    }));
}

test("returns initial progress for a new user", async t => {
    await mockProgressQuery(t, () => createInitialProgress());

    const result = await getUserProgress(userId);

    assert.equal(result.currentLevel, 1);
    assert.deepEqual(result.completedLevels, []);
    assert.equal(result.shipState, null);
    assert.equal(result.gameCompleted, false);
    assert.equal(result.levelResults.length, 0);
});

test("returns saved progress for a returning user", async t => {
    const progress = createInitialProgress();

    progress.currentLevel = 3;
    progress.completedLevels = [1, 2];
    progress.shipState = { shipIntegrity: 85 };
    progress.levelResults = [
        {
            levelId: 1,
            completedAt: new Date("2026-12-16T10:00:00.000Z"),
            metrics: { score: 150, stones: 3 }
        },
        {
            levelId: 2,
            completedAt: new Date("2026-12-16T11:00:00.000Z"),
            metrics: {
                shipIntegrity: 85,
                waterLevel: 10,
                shipReady: true
            }
        }
    ];

    await mockProgressQuery(t, () => progress);

    const result = await getUserProgress(userId);

    assert.equal(result.currentLevel, 3);
    assert.deepEqual(result.completedLevels, [1, 2]);
    assert.deepEqual(result.shipState, { shipIntegrity: 85 });
    assert.equal(result.levelResults.length, 2);
});

test("throws PROGRESS_STATE_INVALID when progress is missing", async t => {
    await mockProgressQuery(t, () => null);

    await assert.rejects(
        getUserProgress(userId),
        error =>
            error instanceof ProgressServiceError &&
            error.code === "PROGRESS_STATE_INVALID" &&
            error.statusCode === 409
    );
});

test("does not return internal database identifiers", async t => {
    await mockProgressQuery(t, () => createInitialProgress());

    const result = await getUserProgress(userId);

    assert.equal("_id" in result, false);
    assert.equal("userId" in result, false);
});

test("propagates database errors", async t => {
    const databaseError = new Error("Database connection failed");

    await mockProgressQuery(t, async () => {
        throw databaseError;
    });

    await assert.rejects(
        getUserProgress(userId),
        error => error === databaseError
    );
});

const missingCurrentLevel = createInitialProgress();
delete missingCurrentLevel.currentLevel;

const invalidRecords = [
    ["string currentLevel", { ...createInitialProgress(), currentLevel: "1" }],
    ["missing currentLevel", missingCurrentLevel],
    ["invalid updatedAt", { ...createInitialProgress(), updatedAt: new Date("invalid") }],
    ["invalid completedAt", {
        ...createInitialProgress(),
        currentLevel: 2,
        completedLevels: [1],
        levelResults: [{
            levelId: 1,
            completedAt: new Date("invalid"),
            metrics: { score: 150, stones: 3 }
        }]
    }]
];

for (const [name, progress] of invalidRecords) {
    test(`rejects stored progress with ${name}`, async t => {
        await mockProgressQuery(t, async () => progress);

        await assert.rejects(
            getUserProgress(userId),
            error =>
                error instanceof ProgressServiceError &&
                error.code === "PROGRESS_STATE_INVALID" &&
                error.statusCode === 409
        );
    });
}