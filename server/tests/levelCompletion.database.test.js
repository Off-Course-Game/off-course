import "dotenv/config";

import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// Match the existing C01 database-test configuration. Never use MONGODB_URI.
const uri = process.env.MONGODB_TEST_URI;
const dbName = "off_course_test";

if (!uri) throw new Error("MONGODB_TEST_URI is not configured");

if (new URL(uri).pathname.replace(/^\/+/, "") !== `off_course_test`) {
    throw new Error("Tests can only run against off_course_test");
}

test("C04 real MongoDB + protected HTTP integration", { timeout: 120_000 }, async t => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = randomBytes(32).toString("hex");
    process.env.CLIENT_URL = "http://localhost:5173";

    const { default: mongoose } = await import("mongoose");
    const { default: bcrypt } = await import("bcrypt");
    const { default: request } = await import("supertest");
    const { default: app } = await import("../src/app.js");
    const { default: User } = await import("../src/models/User.js");
    const { default: GameProgress } = await import("../src/models/GameProgress.js");
    const { createSessionToken, SESSION_COOKIE_NAME } = await import("../src/utils/authSession.js");
    const { createLevelCompletionService } = await import("../src/services/levelCompletionService.js");
    const { createLevelCompletionRepository } = await import("../src/services/levelCompletionRepository.js");
    const levelCompletionRepository = createLevelCompletionRepository(GameProgress);
    const { LEVEL_COMPLETION_RULES } = await import("../src/config/levelCompletionRules.js");

    // Track only IDs allocated by this test run, including partial setup failures.
    const testUserIds = [];

    try {
        await mongoose.connect(uri, {
            dbName,
            serverSelectionTimeoutMS: 8000
        });

        assert.equal(mongoose.connection.name, dbName);

        await Promise.all([
            User.init(),
            GameProgress.init()
        ]);

        const passwordHash = await bcrypt.hash(
            randomBytes(16).toString("hex"),
            10
        );

        let serial = 0;

        async function createUser({ withProgress = true } = {}) {
            const name = `c04_${++serial}_${randomBytes(4).toString("hex")}`;

            const userId = new mongoose.Types.ObjectId();

            testUserIds.push(userId);

            const user = await User.create({
                _id: userId,
                username: name,
                email: `${name}@example.test`,
                characterName: "C04 Test",
                passwordHash,
                tutorialCompleted: true
            });

            if (withProgress) {
                await GameProgress.create({
                    userId: user._id
                });
            }

            return user._id.toString();
        }

        const cookie = id =>
            `${SESSION_COOKIE_NAME}=${createSessionToken(id)}`;

        const post = (id, level, body) =>
            request(app)
                .post(`/api/game/levels/${level}/complete`)
                .set("Origin", process.env.CLIENT_URL)
                .set("X-CSRF-Protection", "1")
                .set("Cookie", cookie(id))
                .send(body);

        const verifyError = (res, status, code) => {
            assert.equal(
                res.status,
                status,
                JSON.stringify(res.body)
            );

            assert.equal(res.body.success, false);
            assert.equal(res.body.error.code, code);
        };

        const fixtureRules = {
            level1MinimumScore: 100,
            level5RequiredPuzzles: 3
        };

        const fixtureService = createLevelCompletionService({
            repository: levelCompletionRepository,
            rules: fixtureRules
        });

        const level1 = {
            metrics: {
                score: 100,
                stones: 2
            }
        };

        const level2 = {
            metrics: {
                shipIntegrity: 85.5,
                waterLevel: 10,
                shipReady: true
            },
            shipState: {
                shipIntegrity: 85.5
            }
        };

        const level3 = {
            metrics: {
                shipIntegrity: 40
            }
        };

        const level4 = {
            metrics: {
                mapCollected: true
            }
        };

        const level5 = {
            metrics: {
                puzzlesSolved: 3,
                puzzleProgress: 100,
                treasureReady: true
            }
        };

        const load = id =>
            GameProgress.findOne({ userId: id }).lean();

        await t.test(
            "full sequence uses real Mongoose/MongoDB with test-only rules",
            async () => {
                const id = await createUser();

                const inputs = [
                    level1,
                    level2,
                    level3,
                    level4,
                    level5
                ];

                for (let n = 1; n <= 5; n++) {
                    const p = await fixtureService(
                        id,
                        String(n),
                        inputs[n - 1]
                    );

                    assert.equal(
                        p.currentLevel,
                        Math.min(n + 1, 5)
                    );

                    assert.equal(p.gameCompleted, n === 5);
                    assert.equal(p.levelResults.length, n);

                    assert.deepEqual(
                        p.completedLevels,
                        Array.from({ length: n }, (_, i) => i + 1)
                    );

                    assert.deepEqual(
                        p.shipState,
                        n >= 2 ? { shipIntegrity: 85.5 } : null
                    );

                    assert.equal(
                        p.updatedAt,
                        p.levelResults[n - 1].completedAt
                    );

                    const saved = await load(id);

                    assert.deepEqual(
                        saved.completedLevels,
                        p.completedLevels
                    );

                    assert.equal(saved.levelResults.length, n);

                    assert.equal(
                        saved.shipState?.shipIntegrity,
                        n >= 2 ? 85.5 : undefined
                    );
                }

                await assert.rejects(
                    fixtureService(id, "5", level5),
                    { code: "GAME_ALREADY_COMPLETED" }
                );
            }
        );

        await t.test(
            "parallel final-stage writes can finish the game only once",
            async () => {
                const id = await createUser();

                for (const [n, input] of [
                    [1, level1],
                    [2, level2],
                    [3, level3],
                    [4, level4]
                ]) {
                    await fixtureService(id, String(n), input);
                }

                const results = await Promise.allSettled([
                    fixtureService(id, "5", level5),
                    fixtureService(id, "5", level5)
                ]);

                assert.equal(
                    results.filter(r => r.status === "fulfilled").length,
                    1
                );

                assert.equal(
                    results.find(r => r.status === "rejected").reason.code,
                    "GAME_ALREADY_COMPLETED"
                );

                const final = await load(id);

                assert.equal(final.currentLevel, 5);
                assert.equal(final.gameCompleted, true);
                assert.deepEqual(final.completedLevels, [1, 2, 3, 4, 5]);
                assert.equal(final.levelResults.length, 5);
                assert.equal(final.shipState.shipIntegrity, 85.5);
            }
        );

        await t.test(
            "actual app rejects CSRF, missing/invalid auth, malformed JSON, invalid ID and locked level",
            async () => {
                const id = await createUser();
                const path = "/api/game/levels/1/complete";

                verifyError(
                    await request(app)
                        .post(path)
                        .set("Cookie", cookie(id))
                        .send(level1),
                    403,
                    "CSRF_VALIDATION_FAILED"
                );

                verifyError(
                    await request(app)
                        .post(path)
                        .set("Origin", process.env.CLIENT_URL)
                        .set("X-CSRF-Protection", "1")
                        .send(level1),
                    401,
                    "UNAUTHORIZED"
                );

                verifyError(
                    await request(app)
                        .post(path)
                        .set("Origin", process.env.CLIENT_URL)
                        .set("X-CSRF-Protection", "1")
                        .set("Cookie", `${SESSION_COOKIE_NAME}=invalid`)
                        .send(level1),
                    401,
                    "UNAUTHORIZED"
                );

                verifyError(
                    await request(app)
                        .post(path)
                        .set("Origin", process.env.CLIENT_URL)
                        .set("X-CSRF-Protection", "1")
                        .set("Cookie", cookie(id))
                        .set("Content-Type", "application/json")
                        .send("{"),
                    400,
                    "VALIDATION_ERROR"
                );

                verifyError(
                    await post(id, 6, level1),
                    404,
                    "LEVEL_NOT_FOUND"
                );

                verifyError(
                    await post(id, 2, level2),
                    409,
                    "LEVEL_LOCKED"
                );

                assert.deepEqual(
                    (await load(id)).completedLevels,
                    []
                );
            }
        );

        await t.test(
            "overlapping errors follow contract precedence without changing progress",
            async () => {
                const id = await createUser();
                const before = await load(id);
                const path = "/api/game/levels/1/complete";

                assert.ok(before);
                assert.equal(before.currentLevel, 1);

                // CSRF takes precedence over malformed JSON.
                verifyError(
                    await request(app)
                        .post(path)
                        .set("Origin", process.env.CLIENT_URL)
                        .set("Cookie", cookie(id))
                        .set("Content-Type", "application/json")
                        .send("{"),
                    403,
                    "CSRF_VALIDATION_FAILED"
                );

                assert.deepEqual(await load(id), before);

                // Malformed JSON takes precedence over missing authentication.
                verifyError(
                    await request(app)
                        .post(path)
                        .set("Origin", process.env.CLIENT_URL)
                        .set("X-CSRF-Protection", "1")
                        .set("Content-Type", "application/json")
                        .send("{"),
                    400,
                    "VALIDATION_ERROR"
                );

                assert.deepEqual(await load(id), before);

                // Invalid payload takes precedence over a locked level.
                verifyError(
                    await post(id, 2, {
                        ...level2,
                        metrics: {
                            ...level2.metrics,
                            shipReady: false
                        }
                    }),
                    400,
                    "VALIDATION_ERROR"
                );

                assert.deepEqual(await load(id), before);

                // A locked level takes precedence over a missing game rule.
                const missingRuleService = createLevelCompletionService({
                    repository: levelCompletionRepository,
                    rules: {
                        ...fixtureRules,
                        level5RequiredPuzzles: null
                    }
                });

                await assert.rejects(
                    () => missingRuleService(id, "5", level5),
                    {
                        statusCode: 409,
                        code: "LEVEL_LOCKED"
                    }
                );

                assert.deepEqual(await load(id), before);
            }
        );

        await t.test(
            "missing progress fails without auto-creating a document",
            async () => {
                const id = await createUser({
                    withProgress: false
                });

                verifyError(
                    await post(id, 1, level1),
                    409,
                    "PROGRESS_STATE_INVALID"
                );

                assert.equal(await load(id), null);
            }
        );

        await t.test(
            "real HTTP concurrent saves, ship state, replay and account isolation",
            async () => {
                const id = await createUser();
                const other = await createUser();

                // Prepare a genuine completed stage 1 with isolated fixture rules.
                await fixtureService(id, "1", level1);

                const before = await load(id);

                verifyError(
                    await post(id, 2, {
                        ...level2,
                        userId: other
                    }),
                    400,
                    "VALIDATION_ERROR"
                );

                verifyError(
                    await post(id, 2, {
                        ...level2,
                        shipState: { shipIntegrity: 100 }
                    }),
                    400,
                    "VALIDATION_ERROR"
                );

                verifyError(
                    await post(id, 2, {
                        metrics: {
                            ...level2.metrics,
                            shipReady: false
                        },
                        shipState: level2.shipState
                    }),
                    400,
                    "VALIDATION_ERROR"
                );

                assert.deepEqual(await load(id), before);

                const results = await Promise.all([
                    post(id, 2, level2),
                    post(id, 2, level2),
                    post(id, 2, level2)
                ]);

                assert.equal(
                    results.filter(r => r.status === 200).length,
                    1,
                    JSON.stringify(results.map(r => r.body))
                );

                for (const r of results.filter(r => r.status !== 200)) {
                    verifyError(
                        r,
                        409,
                        "LEVEL_ALREADY_COMPLETED"
                    );
                }

                const p = results.find(
                    r => r.status === 200
                ).body.data.progress;

                assert.deepEqual(
                    Object.keys(p).sort(),
                    [
                        "currentLevel",
                        "completedLevels",
                        "shipState",
                        "levelResults",
                        "gameCompleted",
                        "updatedAt"
                    ].sort()
                );

                assert.deepEqual(
                    p.shipState,
                    { shipIntegrity: 85.5 }
                );

                assert.deepEqual(
                    Object.keys(p.levelResults[1]).sort(),
                    ["levelId", "completedAt", "metrics"].sort()
                );

                assert.deepEqual(
                    (await load(id)).completedLevels,
                    [1, 2]
                );

                assert.equal(
                    (await load(id)).levelResults.length,
                    2
                );

                assert.deepEqual(
                    (await load(other)).completedLevels,
                    []
                );

                verifyError(
                    await post(id, 2, {
                        ...level2,
                        metrics: {
                            ...level2.metrics,
                            shipIntegrity: 99
                        },
                        shipState: {
                            shipIntegrity: 99
                        }
                    }),
                    409,
                    "LEVEL_ALREADY_COMPLETED"
                );

                verifyError(
                    await post(id, 3, {
                        ...level3,
                        shipState: {
                            shipIntegrity: 100
                        }
                    }),
                    400,
                    "VALIDATION_ERROR"
                );

                const sea = await post(id, 3, level3);

                assert.equal(
                    sea.status,
                    200,
                    JSON.stringify(sea.body)
                );

                assert.deepEqual(
                    sea.body.data.progress.shipState,
                    { shipIntegrity: 85.5 }
                );

                assert.equal(
                    sea.body.data.progress.levelResults[2].metrics.shipIntegrity,
                    40
                );

                const fortress = await post(id, 4, level4);

                assert.equal(
                    fortress.status,
                    200,
                    JSON.stringify(fortress.body)
                );

                if (LEVEL_COMPLETION_RULES.level5RequiredPuzzles === null) {
                    verifyError(
                        await post(id, 5, level5),
                        503,
                        "SERVICE_UNAVAILABLE"
                    );

                    assert.deepEqual(
                        (await load(id)).completedLevels,
                        [1, 2, 3, 4]
                    );
                } else {
                    const final = await post(id, 5, {
                        metrics: {
                            ...level5.metrics,
                            puzzlesSolved:
                                LEVEL_COMPLETION_RULES.level5RequiredPuzzles
                        }
                    });

                    assert.equal(
                        final.status,
                        200,
                        JSON.stringify(final.body)
                    );

                    assert.equal(
                        final.body.data.progress.gameCompleted,
                        true
                    );

                    assert.equal(
                        final.body.data.progress.currentLevel,
                        5
                    );
                }
            }
        );

        await t.test(
            "actual app honors approved stage 1 rule or fails closed while pending",
            async () => {
                const id = await createUser();

                if (LEVEL_COMPLETION_RULES.level1MinimumScore === null) {
                    verifyError(
                        await post(id, 1, level1),
                        503,
                        "SERVICE_UNAVAILABLE"
                    );

                    assert.deepEqual(
                        (await load(id)).completedLevels,
                        []
                    );
                } else {
                    const minimum =
                        LEVEL_COMPLETION_RULES.level1MinimumScore;

                    if (minimum > 0) {
                        verifyError(
                            await post(id, 1, {
                                metrics: {
                                    score: minimum - 1,
                                    stones: 2
                                }
                            }),
                            400,
                            "VALIDATION_ERROR"
                        );
                    }

                    const result = await post(id, 1, {
                        metrics: {
                            score: minimum,
                            stones: 2
                        }
                    });

                    assert.equal(
                        result.status,
                        200,
                        JSON.stringify(result.body)
                    );
                }
            }
        );

        await t.test(
            "inconsistent stored data is rejected, never automatically repaired",
            async () => {
                const id = await createUser();

                // Corrupt ONLY a test row deliberately, bypassing schema validators.
                await GameProgress.collection.updateOne(
                    {
                        userId: new mongoose.Types.ObjectId(id)
                    },
                    {
                        $set: {
                            currentLevel: 4
                        }
                    }
                );

                const before = await load(id);

                verifyError(
                    await post(id, 4, level4),
                    409,
                    "PROGRESS_STATE_INVALID"
                );

                assert.deepEqual(
                    await load(id),
                    before
                );
            }
        );

    } finally {
        // Guard cleanup against an unexpected connection or database name.
        try {
            if (testUserIds.length > 0) {
                assert.equal(
                    mongoose.connection.readyState,
                    1,
                    "Cannot clean up test records: database disconnected"
                );

                assert.equal(
                    mongoose.connection.name,
                    dbName
                );

                await GameProgress.deleteMany({
                    userId: {
                        $in: testUserIds
                    }
                });

                await User.deleteMany({
                    _id: {
                        $in: testUserIds
                    }
                });
            }
        } finally {
            await mongoose.disconnect();
        }
    }
});