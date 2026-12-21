import "dotenv/config";

import mongoose from "mongoose";
import assert from "node:assert/strict";
import { before, after, test } from "node:test";

import GameProgress from "../src/models/GameProgress.js";

import {
    getUserProgress
} from "../src/services/gameProgressService.js";

// Make sure tests never connect to DEV or another database.
const uri = process.env.MONGODB_TEST_URI;

if (!uri) {
    throw new Error("MONGODB_TEST_URI is not configured");
}

const databaseName = new URL(uri).pathname
    .replace(/^\/+/, "")
    .split("?")[0];

if (databaseName !== "off_course_test") {
    throw new Error("Tests can only run against off_course_test");
}

// Connect to the test database before running tests.
before(async () => {
    await mongoose.connect(uri);

    // Make sure the unique userId index exists.
    await GameProgress.init();
});

// Disconnect after all tests finish.
after(async () => {
    await mongoose.disconnect();
});

test("GameProgress saves and retrieves a document from MongoDB", async () => {
    const userId = new mongoose.Types.ObjectId();

    try {
        await GameProgress.create({ userId });

        const savedProgress = await GameProgress.findOne({ userId });

        assert.ok(savedProgress);
        assert.equal(savedProgress.currentLevel, 1);
        assert.deepEqual(savedProgress.completedLevels, []);
        assert.deepEqual(savedProgress.levelResults, []);
        assert.equal(savedProgress.shipState, null);
        assert.equal(savedProgress.gameCompleted, false);
    } finally {
        // Delete only the document created by this test.
        await GameProgress.deleteOne({ userId });
    }
});

test("GameProgress does not allow duplicate userId documents", async () => {
    const userId = new mongoose.Types.ObjectId();

    try {
        await GameProgress.create({ userId });

        await assert.rejects(
            GameProgress.create({ userId }),
            error => error.code === 11000
        );
    } finally {
        await GameProgress.deleteOne({ userId });
    }
});

test("GameProgress rejects unknown fields", () => {
    assert.throws(
        () => new GameProgress({
            userId: new mongoose.Types.ObjectId(),
            unknown: 1
        }),
        {
            name: "StrictModeError",
            path: "unknown"
        }
    );
});

test("GameProgress rejects inconsistent progress and does not save it", async () => {
    const userId = new mongoose.Types.ObjectId();

    try {
        await assert.rejects(
            GameProgress.create({ userId, currentLevel: 3 }),
            error => error.name === "ValidationError" && "currentLevel" in error.errors
        );

        assert.equal(await GameProgress.countDocuments({ userId }), 0);
    } finally {
        await GameProgress.deleteOne({ userId });
    }
});


test("getUserProgress retrieves real progress from MongoDB", async () => {
    const userId = new mongoose.Types.ObjectId();

    try {
        // Create a real progress document in the test database.
        await GameProgress.create({ userId });

        // Call the actual service, without mocking findOne.
        const progress = await getUserProgress(userId);

        // Verify the returned progress.
        assert.equal(progress.currentLevel, 1);
        assert.deepEqual(progress.completedLevels, []);
        assert.equal(progress.shipState, null);
        assert.deepEqual(progress.levelResults, []);
        assert.equal(progress.gameCompleted, false);

        // Internal database IDs must not be exposed.
        assert.equal("_id" in progress, false);
        assert.equal("userId" in progress, false);

    } finally {
        // Remove only the document created by this test.
        await GameProgress.deleteOne({ userId });
    }
});
