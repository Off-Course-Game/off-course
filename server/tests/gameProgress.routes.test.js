import mongoose from "mongoose";
import request from "supertest";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, after, test } from "node:test";

import app from "../src/app.js";
import User from "../src/models/User.js";
import GameProgress from "../src/models/GameProgress.js";
import bcrypt from "bcrypt";

const uri = process.env.MONGODB_TEST_URI;
const clientOrigin = process.env.CLIENT_URL;
const password = "StrongPassword123!";

if (!uri) {
    throw new Error("MONGODB_TEST_URI is not configured");
}

const databaseName = new URL(uri).pathname
    .replace(/^\/+/, "")
    .split("?")[0];

if (databaseName !== "off_course_test") {
    throw new Error("Tests can only run against off_course_test");
}

if (!clientOrigin) {
    throw new Error("CLIENT_URL is not configured");
}

before(async () => {
    await mongoose.connect(uri, { dbName: "off_course_test" });
    await User.init();
    await GameProgress.init();
});

after(async () => {
    await mongoose.disconnect();
});

function uniqueUsername() {
    return `progress${randomBytes(5).toString("hex")}`;
}

async function cleanupUser(username) {
    const user = await User.findOne({ username });

    if (!user) return;

    await GameProgress.deleteOne({ userId: user._id });
    await User.deleteOne({ _id: user._id });
}

// 1. A request without authentication must be rejected.

test("GET /api/game/progress rejects an unauthenticated request", async () => {
    const response = await request(app)
        .get("/api/game/progress");

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
});

// 2. An authenticated user receives their real progress.

test("GET /api/game/progress returns the authenticated user's progress", async () => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        // 1. Create a real test user directly in MongoDB.
        const passwordHash = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            email: `${username}@example.com`,
            passwordHash,
            characterName: "Captain Maya"
        });

        // 2. Create the user's initial game progress.
        await GameProgress.create({
            userId: user._id
        });

        // 3. Login through the real authentication API.
        const login = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(login.status, 200);

        // 4. Request progress using the authentication Cookie.
        const response = await agent.get("/api/game/progress");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        const progress = response.body.data.progress;

        assert.equal(progress.currentLevel, 1);
        assert.deepEqual(progress.completedLevels, []);
        assert.equal(progress.shipState, null);
        assert.deepEqual(progress.levelResults, []);
        assert.equal(progress.gameCompleted, false);

        assert.ok(progress.updatedAt);
        assert.equal("_id" in progress, false);
        assert.equal("userId" in progress, false);

        // Reject malformed stored values without casting or repairing them.
        for (const update of [
            { $set: { currentLevel: "1" } },
            { $unset: { currentLevel: "" } }
        ]) {
            await GameProgress.collection.updateOne(
                { userId: user._id },
                update
            );

            const before = await GameProgress.collection.findOne({
                userId: user._id
            });

            for (const path of [
                "/api/game/progress",
                "/api/game/levels",
                "/api/game/summary"
            ]) {
                const response = await agent.get(path);

                assert.equal(response.status, 409);
                assert.equal(response.body.success, false);
                assert.equal(
                    response.body.error.code,
                    "PROGRESS_STATE_INVALID"
                );
            }

            const after = await GameProgress.collection.findOne({
                userId: user._id
            });

            assert.deepEqual(after, before);
        }

    } finally {
        await cleanupUser(username);
    }
});

test("GET /api/game/progress returns only the authenticated user's progress", async () => {
    const usernameA = uniqueUsername();
    const usernameB = uniqueUsername();

    const agentA = request.agent(app);
    const agentB = request.agent(app);

    try {
        // Create two real users in the test database.
        const passwordHash = await bcrypt.hash(password, 10);

        const userA = await User.create({
            username: usernameA,
            email: `${usernameA}@example.com`,
            passwordHash,
            characterName: "Captain A"
        });

        const userB = await User.create({
            username: usernameB,
            email: `${usernameB}@example.com`,
            passwordHash,
            characterName: "Captain B"
        });

        // User A: initial progress.
        await GameProgress.create({
            userId: userA._id
        });

        // User B: completed levels 1 and 2.
        await GameProgress.create({
            userId: userB._id,
            currentLevel: 3,
            completedLevels: [1, 2],
            shipState: {
                shipIntegrity: 85
            },
            levelResults: [
                {
                    levelId: 1,
                    completedAt: new Date("2026-12-03T10:30:00.000Z"),
                    metrics: {
                        score: 150,
                        stones: 3
                    }
                },
                {
                    levelId: 2,
                    completedAt: new Date("2026-12-03T10:45:00.000Z"),
                    metrics: {
                        shipIntegrity: 85,
                        waterLevel: 10,
                        shipReady: true
                    }
                }
            ],
            gameCompleted: false
        });

        // Login as User A.
        const loginA = await agentA
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: usernameA,
                password
            });

        assert.equal(loginA.status, 200);

        // Login as User B.
        const loginB = await agentB
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: usernameB,
                password
            });

        assert.equal(loginB.status, 200);

        // Request progress independently for each user.
        const responseA = await agentA.get("/api/game/progress");
        const responseB = await agentB.get("/api/game/progress");

        const spoofedProgress = await agentA
            .get(`/api/game/progress?userId=${userB._id}`);

        const spoofedLevels = await agentA
            .get(`/api/game/levels?userId=${userB._id}`);

        const spoofedSummary = await agentA
            .get(`/api/game/summary?userId=${userB._id}`);

        assert.equal(responseA.status, 200);
        assert.equal(responseB.status, 200);

        const progressA = responseA.body.data.progress;
        const progressB = responseB.body.data.progress;

        // Query parameters must never override the authenticated identity.
        assert.equal(spoofedProgress.status, 200);
        assert.equal(
            spoofedProgress.body.data.progress.currentLevel,
            1
        );
        assert.deepEqual(
            spoofedProgress.body.data.progress.completedLevels,
            []
        );

        assert.equal(spoofedLevels.status, 200);
        assert.deepEqual(
            spoofedLevels.body.data.levels,
            [
                { levelId: 1, status: "AVAILABLE" },
                { levelId: 2, status: "LOCKED" },
                { levelId: 3, status: "LOCKED" },
                { levelId: 4, status: "LOCKED" },
                { levelId: 5, status: "LOCKED" }
            ]
        );

        assert.equal(spoofedSummary.status, 200);
        assert.equal(
            spoofedSummary.body.data.gameCompleted,
            false
        );
        assert.deepEqual(
            spoofedSummary.body.data.completedLevels,
            []
        );
        assert.deepEqual(
            spoofedSummary.body.data.levelResults,
            []
        );

        // User A must receive only their initial progress.
        assert.equal(progressA.currentLevel, 1);
        assert.deepEqual(progressA.completedLevels, []);

        // User B must receive only their saved progress.
        assert.equal(progressB.currentLevel, 3);
        assert.deepEqual(progressB.completedLevels, [1, 2]);
        assert.deepEqual(progressB.shipState, {
            shipIntegrity: 85
        });

        // Internal IDs must not be exposed.
        assert.equal("userId" in progressA, false);
        assert.equal("userId" in progressB, false);

    } finally {
        await cleanupUser(usernameA);
        await cleanupUser(usernameB);
    }
});

test("Completing onboarding updates the user without changing game progress", async () => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        // Create a test user.
        const passwordHash = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            email: `${username}@example.com`,
            passwordHash,
            characterName: "Captain Maya"
        });

        await GameProgress.create({
            userId: user._id
        });

        // Login using the real authentication API.
        const login = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(login.status, 200);

        // Read onboarding state before completion.
        const profileBefore = await agent.get("/api/auth/me");

        assert.equal(profileBefore.status, 200);
        assert.equal(
            profileBefore.body.data.user.tutorialCompleted,
            false
        );

        // Save game progress before completing onboarding.
        const progressBefore = await GameProgress.findOne({
            userId: user._id
        }).lean();

        assert.ok(progressBefore);

        // Complete onboarding.
        const response = await agent
            .patch("/api/users/me/tutorial")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                tutorialCompleted: true
            });

        assert.equal(response.status, 200);

        // Read the updated onboarding state.
        const profileAfter = await agent.get("/api/auth/me");

        assert.equal(profileAfter.status, 200);
        assert.equal(
            profileAfter.body.data.user.tutorialCompleted,
            true
        );

        // Verify that game progress remains unchanged.
        const progressAfter = await GameProgress.findOne({
            userId: user._id
        }).lean();

        assert.deepEqual(progressAfter, progressBefore);

    } finally {
        await cleanupUser(username);
    }
});

test("GET /api/game/progress rejects an invalid JWT", async () => {
    const response = await request(app)
        .get("/api/game/progress")
        .set("Cookie", "off_course_session=invalid-token");

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
});

test("GET /api/game/progress returns 500 when the progress query fails", async (t) => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        // Create a real test user.
        const passwordHash = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            email: `${username}@example.com`,
            passwordHash,
            characterName: "Captain Maya"
        });

        await GameProgress.create({
            userId: user._id
        });

        // Login using the real authentication API.
        const login = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(login.status, 200);

        // Simulate a database failure.
        const findOneMock = t.mock.method(
            GameProgress,
            "findOne",
            () => ({
                lean: async () => {
                    throw new Error("Simulated database failure");
                }
            })
        );

        try {
            const response = await agent
                .get("/api/game/progress");

            assert.equal(response.status, 500);
            assert.equal(response.body.success, false);
            assert.equal(
                response.body.error.code,
                "INTERNAL_ERROR"
            );
            assert.equal(
                response.body.error.message,
                "An unexpected server error occurred"
            );

            assert.equal(findOneMock.mock.callCount(), 1);

        } finally {
            findOneMock.mock.restore();
        }

    } finally {
        await cleanupUser(username);
    }
});

test("GET /api/game/levels and summary reject unauthenticated requests", async () => {
    for (const path of [
        "/api/game/levels",
        "/api/game/summary"
    ]) {
        const response = await request(app).get(path);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
        assert.equal(response.body.error.code, "UNAUTHORIZED");
    }
});

test("GET /api/game/levels and summary return the authenticated user's saved data", async () => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        const passwordHash = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            email: `${username}@example.com`,
            passwordHash,
            characterName: "Captain Maya"
        });

        await GameProgress.create({
            userId: user._id,
            currentLevel: 3,
            completedLevels: [1, 2],
            shipState: {
                shipIntegrity: 85
            },
            levelResults: [
                {
                    levelId: 1,
                    completedAt: new Date("2026-12-03T10:30:00.000Z"),
                    metrics: {
                        score: 150,
                        stones: 3
                    }
                },
                {
                    levelId: 2,
                    completedAt: new Date("2026-12-03T10:45:00.000Z"),
                    metrics: {
                        shipIntegrity: 85,
                        waterLevel: 10,
                        shipReady: true
                    }
                }
            ],
            gameCompleted: false
        });

        const login = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(login.status, 200);

        // Check level statuses.
        const levelsResponse = await agent.get("/api/game/levels");

        assert.equal(levelsResponse.status, 200);
        assert.deepEqual(
            levelsResponse.body.data.levels,
            [
                { levelId: 1, status: "COMPLETED" },
                { levelId: 2, status: "COMPLETED" },
                { levelId: 3, status: "AVAILABLE" },
                { levelId: 4, status: "LOCKED" },
                { levelId: 5, status: "LOCKED" }
            ]
        );

        // Check saved game summary.
        const summaryResponse = await agent.get("/api/game/summary");

        assert.equal(summaryResponse.status, 200);
        assert.equal(summaryResponse.body.data.gameCompleted, false);
        assert.deepEqual(
            summaryResponse.body.data.completedLevels,
            [1, 2]
        );
        assert.equal(
            summaryResponse.body.data.levelResults.length,
            2
        );

    } finally {
        await cleanupUser(username);
    }
});

test("completed game returns a complete DTO and GET endpoints do not modify progress", async () => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        const passwordHash = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            email: `${username}@example.com`,
            passwordHash,
            characterName: "Captain Maya"
        });

        const completedAt = new Date("2026-12-20T10:00:00.000Z");

        await GameProgress.create({
            userId: user._id,
            currentLevel: 5,
            completedLevels: [1, 2, 3, 4, 5],
            shipState: {
                shipIntegrity: 85
            },
            levelResults: [
                {
                    levelId: 1,
                    completedAt,
                    metrics: {
                        score: 150,
                        stones: 3
                    }
                },
                {
                    levelId: 2,
                    completedAt,
                    metrics: {
                        shipIntegrity: 85,
                        waterLevel: 10,
                        shipReady: true
                    }
                },
                {
                    levelId: 3,
                    completedAt,
                    metrics: {
                        shipIntegrity: 85
                    }
                },
                {
                    levelId: 4,
                    completedAt,
                    metrics: {
                        mapCollected: true
                    }
                },
                {
                    levelId: 5,
                    completedAt,
                    metrics: {
                        puzzlesSolved: 3,
                        puzzleProgress: 100,
                        treasureReady: true
                    }
                }
            ],
            gameCompleted: true
        });

        const progressBefore = await GameProgress.findOne({
            userId: user._id
        }).lean();

        const login = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(login.status, 200);

        // Read all three endpoints.
        const progressResponse = await agent.get("/api/game/progress");
        const levelsResponse = await agent.get("/api/game/levels");
        const summaryResponse = await agent.get("/api/game/summary");

        assert.equal(progressResponse.status, 200);
        assert.equal(levelsResponse.status, 200);
        assert.equal(summaryResponse.status, 200);

        // A completed game must not expose another available level.
        assert.deepEqual(
            levelsResponse.body.data.levels,
            [1, 2, 3, 4, 5].map(levelId => ({
                levelId,
                status: "COMPLETED"
            }))
        );

        const expectedResults = [
            {
                levelId: 1,
                completedAt: completedAt.toISOString(),
                metrics: {
                    score: 150,
                    stones: 3
                }
            },
            {
                levelId: 2,
                completedAt: completedAt.toISOString(),
                metrics: {
                    shipIntegrity: 85,
                    waterLevel: 10,
                    shipReady: true
                }
            },
            {
                levelId: 3,
                completedAt: completedAt.toISOString(),
                metrics: {
                    shipIntegrity: 85
                }
            },
            {
                levelId: 4,
                completedAt: completedAt.toISOString(),
                metrics: {
                    mapCollected: true
                }
            },
            {
                levelId: 5,
                completedAt: completedAt.toISOString(),
                metrics: {
                    puzzlesSolved: 3,
                    puzzleProgress: 100,
                    treasureReady: true
                }
            }
        ];

        // Verify the complete public DTO.
        const progress = progressResponse.body.data.progress;

        assert.deepEqual(progress, {
            currentLevel: 5,
            completedLevels: [1, 2, 3, 4, 5],
            shipState: {
                shipIntegrity: 85
            },
            levelResults: expectedResults,
            gameCompleted: true,
            updatedAt: progressBefore.updatedAt.toISOString()
        });

        assert.ok(
            Number.isFinite(Date.parse(progress.updatedAt))
        );

        assert.equal("_id" in progress, false);
        assert.equal("userId" in progress, false);

        // Verify the complete summary.
        assert.deepEqual(summaryResponse.body.data, {
            gameCompleted: true,
            completedLevels: [1, 2, 3, 4, 5],
            levelResults: expectedResults
        });

        // GET requests must not change the database record.
        const progressAfter = await GameProgress.findOne({
            userId: user._id
        }).lean();

        assert.deepEqual(progressAfter, progressBefore);

    } finally {
        await cleanupUser(username);
    }
});

test("Game read endpoints reject inconsistent or missing stored progress", async () => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        const passwordHash = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            email: `${username}@example.com`,
            passwordHash,
            characterName: "Captain Maya"
        });

        // Insert deliberately inconsistent data, bypassing Mongoose validation.
        await GameProgress.collection.insertOne({
            userId: user._id,
            currentLevel: 3,
            completedLevels: [2],
            shipState: null,
            levelResults: [],
            gameCompleted: false,
            updatedAt: new Date()
        });

        const login = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(login.status, 200);

        const response = await agent.get("/api/game/progress");

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.error.code,
            "PROGRESS_STATE_INVALID"
        );

        // Remove progress to simulate a missing persisted record.
        await GameProgress.deleteOne({
            userId: user._id
        });

        // All read endpoints must reject missing progress.
        for (const path of [
            "/api/game/progress",
            "/api/game/levels",
            "/api/game/summary"
        ]) {
            const missingResponse = await agent.get(path);

            assert.equal(missingResponse.status, 409);
            assert.equal(missingResponse.body.success, false);
            assert.equal(
                missingResponse.body.error.code,
                "PROGRESS_STATE_INVALID"
            );
        }

        // Read endpoints must not recreate missing progress.
        const storedProgress = await GameProgress.findOne({
            userId: user._id
        });

        assert.equal(storedProgress, null);

    } finally {
        await cleanupUser(username);
    }
});