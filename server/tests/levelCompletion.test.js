import test from "node:test";
import assert from "node:assert/strict";
import { parseCompletionLevelId, validateLevelCompletionInput, validateCompletionRules } from "../src/utils/levelCompletionValidators.js";
import { createLevelCompletionService } from "../src/services/levelCompletionService.js";
import { createLevelCompletionRepository } from "../src/services/levelCompletionRepository.js";
import { toGameProgressDTO } from "../src/utils/gameProgressDto.js";
import { LEVEL_COMPLETION_RULES } from "../src/config/levelCompletionRules.js";

// Test-only data: not the approved gameplay thresholds.
const RULES = Object.freeze({ level1MinimumScore: 100, level5RequiredPuzzles: 3 });
const USER_A = "000000000000000000000001";
const USER_B = "000000000000000000000002";
const INPUTS = {
    1: { metrics: { score: 100, stones: 2 } },
    2: { metrics: { shipIntegrity: 85.5, waterLevel: 10, shipReady: true }, shipState: { shipIntegrity: 85.5 } },
    3: { metrics: { shipIntegrity: 40 } },
    4: { metrics: { mapCollected: true } },
    5: { metrics: { puzzlesSolved: 3, puzzleProgress: 100, treasureReady: true } }
};

function initial(userId) {
    return {
        _id: `progress-${userId}`, userId, __v: 0, currentLevel: 1,
        completedLevels: [], shipState: null, levelResults: [], gameCompleted: false,
        updatedAt: new Date("2026-01-01T00:00:00.000Z")
    };
}

// An isolated in-memory fake of the repository, NOT a MongoDB atomicity proof.
function setup(rules = RULES) {
    const rows = new Map([[USER_A, initial(USER_A)], [USER_B, initial(USER_B)]]);
    let commits = 0;
    const repository = {
        async findByUserId(id) { return structuredClone(rows.get(id) ?? null); },
        async commitCompletion({ userId, levelId, progress, fields, result }) {
            const row = rows.get(userId);
            if (!row || row._id !== progress._id || row.currentLevel !== levelId || row.gameCompleted ||
                row.completedLevels.includes(levelId) ||
                JSON.stringify(row.completedLevels) !== JSON.stringify(progress.completedLevels) ||
                row.updatedAt.getTime() !== progress.updatedAt.getTime()) return null;
            const updated = {
                ...row, ...fields, completedLevels: [...row.completedLevels, levelId],
                levelResults: [...row.levelResults, result]
            };
            rows.set(userId, structuredClone(updated));
            commits++;
            return structuredClone(updated);
        }
    };
    return { rows, repository, complete: createLevelCompletionService({ repository, rules }), count: () => commits };
}
const rejectCode = (promise, code, statusCode) => assert.rejects(promise, { code, statusCode });

test("canonical IDs 1–5 only", () => {
    for (let id = 1; id <= 5; id++) assert.equal(parseCompletionLevelId(String(id)), id);
    for (const id of [undefined, null, 1, "0", "6", "-1", "01", "1.0", "1e0", " 1", "1 ", "1x", "", "NaN", "Infinity"])
        assert.equal(parseCompletionLevelId(id), null, String(id));
});
for (let id = 1; id <= 5; id++) {
    test(`level ${id} accepts only its valid completion input`, () => {
        const v = validateLevelCompletionInput(id, INPUTS[id]);
        assert.equal(v.isValid, true);
        assert.deepEqual(v.data, INPUTS[id]);
        assert.notEqual(v.data.metrics, INPUTS[id].metrics);
        for (const bad of [null, undefined, [], "bad", {}, { ...INPUTS[id], userId: USER_B },
            { ...INPUTS[id], currentLevel: 5 }, { ...INPUTS[id], attemptId: "a" },
            { ...INPUTS[id], completedAt: "2026-01-01" }, { ...INPUTS[id], gameCompleted: true },
            { ...INPUTS[id], completedLevels: [1, 2] }, { ...INPUTS[id], durationMs: 1 },
            { ...INPUTS[id], reason: "FAILED" }, { ...INPUTS[id], metrics: { ...INPUTS[id].metrics, extra: 1 } }]) {
            assert.equal(validateLevelCompletionInput(id, bad).isValid, false);
        }
    });
}
test("stage 2 requires exact shipState, positive integrity and matching metrics", () => {
    for (const shipState of [undefined, null, [], {}, { shipIntegrity: 100 }, { shipIntegrity: "85.5" },
        { shipIntegrity: 0 }, { shipIntegrity: -1 }, { shipIntegrity: Infinity },
        { shipIntegrity: 85.5, waterLevel: 10 }, { shipIntegrity: 85.5, _id: "bad" }]) {
        assert.equal(validateLevelCompletionInput(2, { metrics: INPUTS[2].metrics, shipState }).isValid, false);
    }
    assert.equal(validateLevelCompletionInput(2, { metrics: INPUTS[2].metrics }).isValid, false);
    for (const id of [1, 3, 4, 5]) assert.equal(validateLevelCompletionInput(id, { ...INPUTS[id], shipState: null }).isValid, false);
});
test("rejects wrong types, out-of-range values, unsuccessful flags", () => {
    for (const [id, key, value] of [[1, "score", "100"], [1, "stones", -1], [1, "score", NaN],
    [2, "shipReady", false], [2, "waterLevel", 101], [2, "shipIntegrity", 0], [3, "shipIntegrity", 0],
    [3, "shipIntegrity", Infinity], [4, "mapCollected", 1], [4, "mapCollected", false],
    [5, "puzzlesSolved", 1.5], [5, "puzzleProgress", 99], [5, "treasureReady", false]]) {
        assert.equal(validateLevelCompletionInput(id, { ...INPUTS[id], metrics: { ...INPUTS[id].metrics, [key]: value } }).isValid, false);
    }
});
test("rule validation enforces score minimum and exact puzzle count", () => {
    assert.equal(validateCompletionRules(1, { score: 99 }, RULES).errors.length, 1);
    assert.equal(validateCompletionRules(1, { score: 100 }, RULES).errors.length, 0);
    assert.equal(validateCompletionRules(1, { score: 101 }, RULES).errors.length, 0);
    for (const n of [2, 4]) assert.equal(validateCompletionRules(5, { puzzlesSolved: n }, RULES).errors.length, 1);
    assert.equal(validateCompletionRules(5, { puzzlesSolved: 3 }, RULES).errors.length, 0);
    for (const invalid of [null, undefined, "100", -1, 1.5, Infinity]) {
        assert.equal(validateCompletionRules(1, { score: 100 }, { level1MinimumScore: invalid }).configured, false);
        assert.equal(validateCompletionRules(5, { puzzlesSolved: 3 }, { level5RequiredPuzzles: invalid }).configured, false);
    }
});
test("production stage 1 requires at least 300 points", () => {
    assert.equal(LEVEL_COMPLETION_RULES.level1MinimumScore, 300);

    const belowMinimum = validateCompletionRules(
        1,
        { score: 299 },
        LEVEL_COMPLETION_RULES
    );

    assert.equal(belowMinimum.configured, true);
    assert.equal(belowMinimum.errors.length, 1);
    assert.equal(belowMinimum.errors[0].field, "metrics.score");

    const atMinimum = validateCompletionRules(
        1,
        { score: 300 },
        LEVEL_COMPLETION_RULES
    );

    assert.equal(atMinimum.configured, true);
    assert.deepEqual(atMinimum.errors, []);

    const aboveMinimum = validateCompletionRules(
        1,
        { score: 301 },
        LEVEL_COMPLETION_RULES
    );

    assert.equal(aboveMinimum.configured, true);
    assert.deepEqual(aboveMinimum.errors, []);
});
test("pending production rules fail closed; no write", async () => {
    const { complete, count } = setup(LEVEL_COMPLETION_RULES);
    if (LEVEL_COMPLETION_RULES.level1MinimumScore === null) {
        await rejectCode(complete(USER_A, "1", INPUTS[1]), "SERVICE_UNAVAILABLE", 503);
        assert.equal(count(), 0);
    } else {
        assert.equal(validateCompletionRules(1, { score: LEVEL_COMPLETION_RULES.level1MinimumScore }, LEVEL_COMPLETION_RULES).configured, true);
    }
    const fixture = setup({ ...RULES, level5RequiredPuzzles: null });
    for (let id = 1; id < 5; id++) await fixture.complete(USER_A, String(id), INPUTS[id]);
    await rejectCode(fixture.complete(USER_A, "5", INPUTS[5]), "SERVICE_UNAVAILABLE", 503);
    assert.equal(fixture.count(), 4);
});

const invalidRuleValues = [
    undefined,
    "100",
    -1,
    1.5,
    Infinity,
    NaN,
    Number.MAX_SAFE_INTEGER + 1
];

test("stage 1 missing or invalid rules fail closed before any write", async () => {
    const invalidConfigs = [
        {},
        ...invalidRuleValues.map(value => ({
            level1MinimumScore: value
        }))
    ];

    for (const config of invalidConfigs) {
        const fixture = setup();
        const before = structuredClone(fixture.rows);

        const complete = createLevelCompletionService({
            rules: {
                level5RequiredPuzzles: RULES.level5RequiredPuzzles,
                ...config
            },
            repository: {
                ...fixture.repository,
                async commitCompletion() {
                    assert.fail("Invalid stage 1 rule must not attempt a write");
                }
            }
        });

        await rejectCode(
            complete(USER_A, "1", INPUTS[1]),
            "SERVICE_UNAVAILABLE",
            503
        );

        assert.equal(fixture.count(), 0);
        assert.deepEqual(fixture.rows, before);
    }
});

test("stage 5 missing or invalid rules fail closed before any write", async () => {
    const fixture = setup();

    for (let id = 1; id < 5; id++) {
        await fixture.complete(USER_A, String(id), INPUTS[id]);
    }

    assert.equal(fixture.rows.get(USER_A).currentLevel, 5);
    assert.equal(fixture.rows.get(USER_A).gameCompleted, false);
    assert.equal(fixture.count(), 4);

    const before = structuredClone(fixture.rows);

    const invalidConfigs = [
        {},
        ...invalidRuleValues.map(value => ({
            level5RequiredPuzzles: value
        }))
    ];

    for (const config of invalidConfigs) {
        const complete = createLevelCompletionService({
            rules: {
                level1MinimumScore: RULES.level1MinimumScore,
                ...config
            },
            repository: {
                ...fixture.repository,
                async commitCompletion() {
                    assert.fail("Invalid stage 5 rule must not attempt a write");
                }
            }
        });

        await rejectCode(
            complete(USER_A, "5", INPUTS[5]),
            "SERVICE_UNAVAILABLE",
            503
        );

        assert.equal(fixture.count(), 4);
        assert.deepEqual(fixture.rows, before);
    }
});

test("stage 5 rejects incorrect puzzle counts before any write", async () => {
    const fixture = setup();

    for (let id = 1; id < 5; id++) {
        await fixture.complete(USER_A, String(id), INPUTS[id]);
    }

    assert.equal(fixture.rows.get(USER_A).currentLevel, 5);
    assert.equal(fixture.rows.get(USER_A).gameCompleted, false);
    assert.equal(fixture.count(), 4);

    const before = structuredClone(fixture.rows);

    const complete = createLevelCompletionService({
        rules: RULES,
        repository: {
            ...fixture.repository,
            async commitCompletion() {
                assert.fail("Incorrect puzzle count must not attempt a write");
            }
        }
    });

    for (const puzzlesSolved of [
        RULES.level5RequiredPuzzles - 1,
        RULES.level5RequiredPuzzles + 1
    ]) {
        await rejectCode(
            complete(USER_A, "5", {
                ...INPUTS[5],
                metrics: {
                    ...INPUTS[5].metrics,
                    puzzlesSolved
                }
            }),
            "VALIDATION_ERROR",
            400
        );

        assert.equal(fixture.count(), 4);
        assert.deepEqual(fixture.rows, before);
    }
});

test("sequential completions 1–5 preserve ship state, then finish with currentLevel 5", async () => {
    const { complete, rows, count } = setup();
    for (let id = 1; id <= 5; id++) {
        const p = await complete(USER_A, String(id), INPUTS[id]);
        assert.equal(p.currentLevel, Math.min(id + 1, 5));
        assert.deepEqual(p.completedLevels, Array.from({ length: id }, (_, i) => i + 1));
        assert.equal(p.levelResults.length, id);
        assert.equal(p.gameCompleted, id === 5);
        assert.deepEqual(p.shipState, id >= 2 ? { shipIntegrity: 85.5 } : null);
        assert.deepEqual(p.levelResults[id - 1].metrics, INPUTS[id].metrics);
        assert.equal(p.levelResults[id - 1].completedAt, p.updatedAt);
    }
    assert.equal(count(), 5);
    assert.equal(rows.get(USER_B).currentLevel, 1);
    await rejectCode(complete(USER_A, "5", INPUTS[5]), "GAME_ALREADY_COMPLETED", 409);
    assert.equal(count(), 5);
});
test("invalid ID, untrusted identity, locked, duplicate, bad body and low score never write", async () => {
    const { complete, count, rows } = setup();
    await rejectCode(complete(undefined, "1", INPUTS[1]), "UNAUTHORIZED", 401);
    await rejectCode(complete(USER_A, "6", INPUTS[1]), "LEVEL_NOT_FOUND", 404);
    await rejectCode(complete(USER_A, "2", INPUTS[2]), "LEVEL_LOCKED", 409);
    await rejectCode(complete(USER_A, "1", { ...INPUTS[1], userId: USER_B }), "VALIDATION_ERROR", 400);
    await rejectCode(complete(USER_A, "1", { metrics: { score: 99, stones: 2 } }), "VALIDATION_ERROR", 400);
    assert.equal(count(), 0);
    await complete(USER_A, "1", INPUTS[1]);
    const snapshot = structuredClone(rows.get(USER_A));
    await rejectCode(complete(USER_A, "1", INPUTS[1]), "LEVEL_ALREADY_COMPLETED", 409);
    assert.deepEqual(rows.get(USER_A), snapshot);
    assert.equal(count(), 1);
});
test("missing and inconsistent progress are not repaired or overwritten", async () => {
    const { complete, rows, count } = setup();
    rows.delete(USER_A);
    await rejectCode(complete(USER_A, "1", INPUTS[1]), "PROGRESS_STATE_INVALID", 409);
    rows.set(USER_A, { ...initial(USER_A), currentLevel: 4 });
    await rejectCode(complete(USER_A, "4", INPUTS[4]), "PROGRESS_STATE_INVALID", 409);
    rows.set(USER_A, { ...initial(USER_A), currentLevel: 2, completedLevels: [1], levelResults: [{ levelId: 1, completedAt: new Date(), metrics: { score: "100", stones: 2 } }] });
    await rejectCode(complete(USER_A, "2", INPUTS[2]), "PROGRESS_STATE_INVALID", 409);
    assert.equal(count(), 0);
});
test("concurrent same-stage requests: orchestration fake accepts exactly one", async () => {
    const { complete, count, rows } = setup();
    const results = await Promise.allSettled([complete(USER_A, "1", INPUTS[1]), complete(USER_A, "1", INPUTS[1])]);
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
    assert.equal(results.find(r => r.status === "rejected").reason.code, "LEVEL_ALREADY_COMPLETED");
    assert.equal(count(), 1);
    assert.deepEqual(rows.get(USER_A).completedLevels, [1]);
});
test("a conditional miss with still-available stage requires reloading, no blind retry", async () => {
    const { repository } = setup();
    let attempts = 0;
    const complete = createLevelCompletionService({ rules: RULES, repository: { ...repository, async commitCompletion() { attempts++; return null; } } });
    await rejectCode(complete(USER_A, "1", INPUTS[1]), "SERVICE_UNAVAILABLE", 503);
    assert.equal(attempts, 1);
});
test("DTO excludes top-level and nested internal IDs, preserves exact public fields", () => {
    const p = toGameProgressDTO({
        ...initial(USER_A), currentLevel: 3, completedLevels: [1, 2],
        shipState: { _id: "internal", shipIntegrity: 85.5 }, levelResults: [1, 2].map(id => ({ _id: "internal", levelId: id, completedAt: new Date(), metrics: INPUTS[id].metrics }))
    });
    assert.deepEqual(Object.keys(p), ["currentLevel", "completedLevels", "shipState", "levelResults", "gameCompleted", "updatedAt"]);
    assert.deepEqual(p.shipState, { shipIntegrity: 85.5 });
    assert.deepEqual(Object.keys(p.levelResults[1]), ["levelId", "completedAt", "metrics"]);
    assert.equal(typeof p.updatedAt, "string");
});


test("persistence adapter validates full candidate before issuing a single guarded update", async () => {
    const events = [];
    const before = initial(USER_A);
    const now = new Date();
    const result = { levelId: 1, completedAt: now, metrics: INPUTS[1].metrics };
    const fields = { currentLevel: 2, gameCompleted: false, updatedAt: now };
    const candidate = { ...before, ...fields, completedLevels: [1], levelResults: [result] };
    class Model {
        constructor(value) { assert.equal(value, candidate); }
        async validate() { events.push("validate"); }
        static findOne(filter) {
            assert.deepEqual(filter, { userId: USER_A });
            return { lean: async () => before };
        }
        static findOneAndUpdate(filter, update, options) {
            events.push("write");
            assert.deepEqual(filter, {
                _id: before._id, userId: USER_A, currentLevel: 1, gameCompleted: false,
                completedLevels: { $eq: [], $ne: 1 }, updatedAt: before.updatedAt
            });
            assert.deepEqual(update, { $set: fields, $push: { completedLevels: 1, levelResults: result } });
            assert.deepEqual(options, { returnDocument: "after", upsert: false, runValidators: false, timestamps: false });
            return { lean: async () => candidate };
        }
    }
    const repository = createLevelCompletionRepository(Model);
    assert.equal(await repository.findByUserId(USER_A), before);
    assert.equal(await repository.commitCompletion({ userId: USER_A, levelId: 1, progress: before, candidate, fields, result }), candidate);
    assert.deepEqual(events, ["validate", "write"]);
});

test("candidate model validation failure prevents any database write", async () => {
    class Model {
        async validate() { throw Object.assign(new Error("internal data"), { name: "ValidationError" }); }
        static findOneAndUpdate() { assert.fail("Must not write after failed validation"); }
    }
    const repository = createLevelCompletionRepository(Model);
    await rejectCode(repository.commitCompletion({ candidate: {} }), "PROGRESS_STATE_INVALID", 409);
});

test("known transient DB error maps to 503; unknown errors remain errors", async () => {
    const network = Object.assign(new Error("sensitive database info"), { name: "MongoNetworkError" });
    const repository = createLevelCompletionRepository({ findOne() { return { lean: async () => { throw network; } }; } });
    await assert.rejects(repository.findByUserId(USER_A), error => error.code === "SERVICE_UNAVAILABLE" &&
        error.statusCode === 503 && !error.message.includes("sensitive"));
    const unexpected = new Error("unexpected");
    const other = createLevelCompletionRepository({ findOne() { throw unexpected; } });
    await assert.rejects(other.findByUserId(USER_A), error => error === unexpected);
});
