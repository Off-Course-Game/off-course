// D09 - security tests. Runs only against the off_course_test database.
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, after, describe, test } from "node:test";

import app from "../src/app.js";
import User from "../src/models/User.js";
import GameProgress from "../src/models/GameProgress.js";

const uri = process.env.MONGODB_TEST_URI;
const origin = process.env.CLIENT_URL;
const password = "StrongPassword123!";

if (!uri || new URL(uri).pathname !== "/off_course_test") {
    throw new Error("Tests can only run against off_course_test");
}
if (!origin) throw new Error("CLIENT_URL is not configured");

const createdUsernames = [];

before(async () => {
    await mongoose.connect(uri, { dbName: "off_course_test" });
    await User.init();
    await GameProgress.init();
});

after(async () => {
    const users = await User.find({ username: { $in: createdUsernames } }, "_id");
    const ids = users.map((u) => u._id);
    await GameProgress.deleteMany({ userId: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
    await mongoose.disconnect();
});

// A request that passes CSRF protection.
const send = (method, path, cookie) => {
    const req = request(app)[method](path)
        .set("Origin", origin)
        .set("X-CSRF-Protection", "1");
    return cookie ? req.set("Cookie", cookie) : req;
};
const get = (path, cookie) => send("get", path, cookie);
const post = (path, cookie) => send("post", path, cookie);
const patch = (path, cookie) => send("patch", path, cookie);

const newData = () => {
    const username = `sec${randomBytes(5).toString("hex")}`;
    createdUsernames.push(username);
    return { username, email: `${username}@example.com`, password, characterName: "Tester" };
};

async function newAccount() {
    const data = newData();
    const res = await post("/api/auth/register").send(data);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return { ...data, id: res.body.data.user.id, cookie: res.headers["set-cookie"][0].split(";")[0] };
}

const expectError = (res, status, code) => {
    assert.equal(res.status, status, JSON.stringify(res.body));
    assert.equal(res.body.error.code, code);
};

const complete = (user, level, body) =>
    post(`/api/game/levels/${level}/complete`, user.cookie).send(body);

const level1 = { metrics: { score: 150, stones: 3 } };
const level2 = {
    metrics: { shipIntegrity: 85, waterLevel: 10, shipReady: true },
    shipState: { shipIntegrity: 85 },
};

describe("registration and login", () => {
    test("duplicate username in capitals", async () => {
        const user = await newAccount();
        const res = await post("/api/auth/register")
            .send({ ...newData(), username: user.username.toUpperCase() });
        expectError(res, 409, "USERNAME_TAKEN");
    });

    test("duplicate email", async () => {
        const user = await newAccount();
        const res = await post("/api/auth/register").send({ ...newData(), email: user.email });
        expectError(res, 409, "EMAIL_TAKEN");
    });

    test("password of 7 characters, or over 72 bytes, is rejected", async () => {
        for (const bad of ["1234567", "\u05D0".repeat(37)]) {
            const res = await post("/api/auth/register").send({ ...newData(), password: bad });
            expectError(res, 400, "VALIDATION_ERROR");
        }
    });

    test("wrong password and unknown user look identical", async () => {
        const user = await newAccount();
        const wrong = await post("/api/auth/login")
            .send({ identifier: user.username, password: "WrongPassword1!" });
        const unknown = await post("/api/auth/login")
            .send({ identifier: "nobody_here_123", password: "WrongPassword1!" });
        expectError(wrong, 401, "INVALID_CREDENTIALS");
        assert.deepEqual(wrong.body, unknown.body);
    });

    test("query injection in identifier", async () => {
        const res = await post("/api/auth/login").send({ identifier: { $ne: null }, password });
        expectError(res, 400, "VALIDATION_ERROR");
        assert.equal(res.headers["set-cookie"], undefined);
    });

    test("no password or hash in responses, cookie is protected", async () => {
        const user = await newAccount();
        const res = await post("/api/auth/login").send({ identifier: user.email, password });
        assert.equal(res.status, 200);
        assert.doesNotMatch(JSON.stringify(res.body), /password|hash|eyJ/i);
        const cookie = res.headers["set-cookie"][0];
        assert.match(cookie, /HttpOnly/);
        assert.match(cookie, /SameSite=Lax/);
        assert.match(cookie, /Path=\/api/);
    });

    test("rate limit after many failed logins", async () => {
        let last;
        for (let i = 0; i < 20; i++) {
            last = await post("/api/auth/login")
                .send({ identifier: "nobody_here_123", password: "WrongPassword1!" });
        }
        assert.equal(last.status, 429);
    });
});

describe("access without permission", () => {
    test("no cookie", async () => {
        for (const path of ["/api/auth/me", "/api/game/progress", "/api/game/levels", "/api/game/summary"]) {
            expectError(await get(path), 401, "UNAUTHORIZED");
        }
    });

    test("tampered, expired, wrongly signed and unsigned tokens", async () => {
        const user = await newAccount();
        const secret = process.env.JWT_SECRET;
        const now = Math.floor(Date.now() / 1000);
        const payload = { sub: user.id, iat: now, exp: now + 86400 };
        const [head, body, signature] = user.cookie.split("=")[1].split(".");
        const flipped = (signature[0] === "A" ? "B" : "A") + signature.slice(1);
        const tokens = [
            `${head}.${body}.${flipped}`,
            jwt.sign({ sub: user.id, iat: now - 90000, exp: now - 3600 }, secret),
            jwt.sign(payload, "x".repeat(40)),
            jwt.sign(payload, null, { algorithm: "none" }),
        ];
        for (const token of tokens) {
            expectError(await get("/api/auth/me", `off_course_session=${token}`), 401, "UNAUTHORIZED");
        }
    });

    test("token of a deleted user", async () => {
        const user = await newAccount();
        await User.deleteOne({ _id: user.id });
        await GameProgress.deleteOne({ userId: user.id });
        expectError(await get("/api/auth/me", user.cookie), 401, "UNAUTHORIZED");
    });

    test("CSRF: missing header or foreign origin", async () => {
        const noHeader = await request(app).post("/api/auth/logout").set("Origin", origin);
        expectError(noHeader, 403, "CSRF_VALIDATION_FAILED");
        const foreign = await post("/api/auth/logout").set("Origin", "https://evil.example");
        expectError(foreign, 403, "CSRF_VALIDATION_FAILED");
    });
});

describe("cheating", () => {
    test("skipping to level 5", async () => {
        const user = await newAccount();
        expectError(await complete(user, 5, { metrics: { objectiveCompleted: true } }), 409, "LEVEL_LOCKED");
    });

    test("completing the same level twice", async () => {
        const user = await newAccount();
        assert.equal((await complete(user, 1, level1)).status, 200);
        expectError(await complete(user, 1, level1), 409, "LEVEL_ALREADY_COMPLETED");
    });

    test("two completions at the same time", async () => {
        const user = await newAccount();
        const results = await Promise.all([complete(user, 1, level1), complete(user, 1, level1)]);
        assert.equal(results.filter((r) => r.status === 200).length, 1);
        const saved = await GameProgress.findOne({ userId: user.id }).lean();
        assert.deepEqual(saved.completedLevels, [1]);
        assert.equal(saved.levelResults.length, 1);
    });

    test("level that does not exist", async () => {
        const user = await newAccount();
        for (const level of ["0", "6", "01", "abc"]) {
            expectError(await complete(user, level, level1), 404, "LEVEL_NOT_FOUND");
        }
    });

    test("bad values and extra fields", async () => {
        const user = await newAccount();
        const bad = [
            { metrics: { score: -1, stones: 3 } },
            { metrics: { score: "150", stones: 3 } },
            { metrics: { score: 1, stones: 3 } },
            { ...level1, gameCompleted: true },
            { ...level1, userId: user.id },
        ];
        for (const body of bad) {
            expectError(await complete(user, 1, body), 400, "VALIDATION_ERROR");
        }
    });

    test("ship integrity of 0 or 101", async () => {
        const user = await newAccount();
        await complete(user, 1, level1);
        for (const value of [0, 101]) {
            const res = await complete(user, 2, {
                metrics: { ...level2.metrics, shipIntegrity: value },
                shipState: { shipIntegrity: value },
            });
            expectError(res, 400, "VALIDATION_ERROR");
        }
    });

    test("broken JSON", async () => {
        const res = await post("/api/auth/login")
            .set("Content-Type", "application/json")
            .send('{"identifier":');
        expectError(res, 400, "VALIDATION_ERROR");
    });
});

describe("account isolation", () => {
    test("one account cannot read or change another", async () => {
        const a = await newAccount();
        const b = await newAccount();
        await complete(a, 1, level1);

        const seenByB = await get(`/api/game/progress?userId=${a.id}`, b.cookie);
        assert.deepEqual(seenByB.body.data.progress.completedLevels, []);

        const attack = await complete(b, 2, { ...level2, userId: a.id });
        assert.equal(attack.status, 400);
        const savedA = await GameProgress.findOne({ userId: a.id }).lean();
        assert.deepEqual(savedA.completedLevels, [1]);
    });

    test("profile update cannot change username or email", async () => {
        const user = await newAccount();
        const res = await patch("/api/users/me", user.cookie)
            .send({ characterName: "New", email: "other@example.com" });
        expectError(res, 400, "VALIDATION_ERROR");
    });
});

describe("headers", () => {
    test("server does not reveal Express", async () => {
        const res = await request(app).get("/api/health");
        assert.equal(res.headers["x-powered-by"], undefined);
    });
});
