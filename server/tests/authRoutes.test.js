
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, after, test } from "node:test";

import app from "../src/app.js";
import User from "../src/models/User.js";
import GameProgress from "../src/models/GameProgress.js";
import { registerUser } from "../src/services/authService.js";

const uri = process.env.MONGODB_TEST_URI;
const clientOrigin = process.env.CLIENT_URL;
const password = "StrongPassword123!";

if (!uri) {
    throw new Error("MONGODB_TEST_URI is not configured");
}

const databaseName = new URL(uri).pathname.replace(/^\/+/, "");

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

// Valid POST requests must include the agreed CSRF headers.
function securePost(path) {
    return request(app)
        .post(path)
        .set("Origin", clientOrigin)
        .set("X-CSRF-Protection", "1");
}

function securePatch(path) {
    return request(app)
        .patch(path)
        .set("Origin", clientOrigin)
        .set("X-CSRF-Protection", "1");
}

function uniqueUsername() {
    return `http${randomBytes(5).toString("hex")}`;
}

function registrationData(username, email = `${username}@example.com`) {
    return {
        username,
        email,
        password,
        characterName: "Captain Maya"
    };
}

async function createAccount(username) {
    return registerUser(registrationData(username));
}

async function cleanupUser(username) {
    const user = await User.findOne({ username });

    if (!user) return;

    await GameProgress.deleteOne({ userId: user._id });
    await User.deleteOne({ _id: user._id });
}

function assertPublicProfile(user, username, id) {
    assert.ok(user.id);

    if (id !== undefined) {
        assert.equal(user.id, id);
    }

    assert.equal(user.username, username);
    assert.equal(user.email, `${username}@example.com`);
    assert.equal(user.characterName, "Captain Maya");
    assert.equal(user.tutorialCompleted, false);
    assert.equal(user.password, undefined);
    assert.equal(user.passwordHash, undefined);
    assert.equal(user.token, undefined);

    assert.deepEqual(Object.keys(user).sort(), [
        "characterName",
        "email",
        "id",
        "tutorialCompleted",
        "username"
    ]);
}

function getSessionCookie(response) {
    const cookies = response.headers["set-cookie"];

    assert.ok(Array.isArray(cookies), "Set-Cookie header must exist");

    const cookie = cookies.find(value =>
        value.startsWith("off_course_session=")
    );

    assert.ok(cookie, "Session cookie must exist");

    return cookie;
}

function assertSessionCookie(response, userId) {
    const cookie = getSessionCookie(response);

    assert.match(cookie, /;\s*HttpOnly(?:;|$)/i);
    assert.match(cookie, /;\s*Path=\/api(?:;|$)/i);
    assert.match(cookie, /;\s*SameSite=Lax(?:;|$)/i);
    assert.match(cookie, /;\s*Max-Age=86400(?:;|$)/i);
    assert.doesNotMatch(cookie, /;\s*Domain=/i);

    if (process.env.NODE_ENV === "production") {
        assert.match(cookie, /;\s*Secure(?:;|$)/i);
    } else {
        assert.doesNotMatch(cookie, /;\s*Secure(?:;|$)/i);
    }

    const token = cookie
        .split(";")[0]
        .slice("off_course_session=".length);

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"]
    });

    assert.equal(payload.sub, userId);
    assert.ok(Number.isInteger(payload.iat));
    assert.ok(Number.isInteger(payload.exp));
    assert.equal(payload.exp - payload.iat, 86400);
}

function assertSessionCookieCleared(response) {
    const cookie = getSessionCookie(response);

    assert.match(cookie, /^off_course_session=;/);
    assert.match(cookie, /;\s*HttpOnly(?:;|$)/i);
    assert.match(cookie, /;\s*Path=\/api(?:;|$)/i);
    assert.match(cookie, /;\s*SameSite=Lax(?:;|$)/i);
    assert.doesNotMatch(cookie, /;\s*Domain=/i);

    if (process.env.NODE_ENV === "production") {
        assert.match(cookie, /;\s*Secure(?:;|$)/i);
    }

    const expires = cookie.match(/;\s*Expires=([^;]+)/i);

    assert.ok(expires, "Cleared cookie must have an expiration date");
    assert.ok(Date.parse(expires[1]) < Date.now());
}

async function loginAndGetCookie(username) {
    const response = await securePost("/api/auth/login")
        .send({
            identifier: username,
            password
        });

    assert.equal(response.status, 200);

    return getSessionCookie(response).split(";")[0];
}


// ==================================================
// Registration
// ==================================================

test("POST /api/auth/register creates account and returns session cookie", async () => {
    const username = uniqueUsername();

    try {
        const agent = request.agent(app);

        const response = await agent
            .post("/api/auth/register")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send(registrationData(username));

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);

        const user = response.body.data.user;

        assertPublicProfile(user, username);
        assertSessionCookie(response, user.id);

        assert.equal(response.body.data.token, undefined);

        const savedUser = await User.findOne({ username });

        assert.ok(savedUser);
        assert.equal(savedUser._id.toString(), user.id);

        const progress = await GameProgress.findOne({
            userId: savedUser._id
        });

        assert.ok(progress);
        assert.equal(progress.currentLevel, 1);
        assert.deepEqual([...progress.completedLevels], []);

        // The agent should automatically reuse the registration cookie.
        const profileResponse = await agent.get("/api/auth/me");

        assert.equal(profileResponse.status, 200);
        assert.equal(profileResponse.body.success, true);

        assertPublicProfile(
            profileResponse.body.data.user,
            username,
            user.id
        );
    } finally {
        await cleanupUser(username);
    }
});


test("POST /api/auth/register rejects duplicate username", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const response = await securePost("/api/auth/register")
            .send(
                registrationData(
                    username.toUpperCase(),
                    `${uniqueUsername()}@example.com`
                )
            );

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(response.body.error.code, "USERNAME_TAKEN");
        assert.equal(response.headers["set-cookie"], undefined);

    } finally {
        await cleanupUser(username);
    }
});

test("POST /api/auth/register rejects duplicate email", async () => {
    const username = uniqueUsername();
    const secondUsername = uniqueUsername();

    try {
        await createAccount(username);

        const response = await securePost("/api/auth/register")
            .send(
                registrationData(
                    secondUsername,
                    `${username}@example.com`.toUpperCase()
                )
            );

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(response.body.error.code, "EMAIL_TAKEN");
        assert.equal(response.headers["set-cookie"], undefined);

        assert.equal(
            await User.countDocuments({ username: secondUsername }),
            0
        );

    } finally {
        await cleanupUser(secondUsername);
        await cleanupUser(username);
    }
});

test("POST /api/auth/register rejects invalid input", async () => {
    const username = uniqueUsername();

    try {
        const response = await securePost("/api/auth/register")
            .send({
                ...registrationData(username),
                password: "short"
            });

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);
        assert.equal(response.body.error.code, "VALIDATION_ERROR");
        assert.equal(response.headers["set-cookie"], undefined);

        assert.equal(
            await User.countDocuments({ username }),
            0
        );

    } finally {
        await cleanupUser(username);
    }
});

// ==================================================
// Login
// ==================================================

test("POST /api/auth/login accepts username", async () => {
    const username = uniqueUsername();

    try {
        const account = await createAccount(username);

        const response = await securePost("/api/auth/login")
            .send({
                identifier: username,
                password
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        assertPublicProfile(
            response.body.data.user,
            username,
            account.id
        );

        assertSessionCookie(response, account.id);
        assert.equal(response.body.data.token, undefined);

    } finally {
        await cleanupUser(username);
    }
});

test("POST /api/auth/login accepts email", async () => {
    const username = uniqueUsername();

    try {
        const account = await createAccount(username);

        const response = await securePost("/api/auth/login")
            .send({
                identifier: `${username}@example.com`.toUpperCase(),
                password
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        assertPublicProfile(
            response.body.data.user,
            username,
            account.id
        );

        assertSessionCookie(response, account.id);
        assert.equal(response.body.data.token, undefined);

    } finally {
        await cleanupUser(username);
    }
});

test("POST /api/auth/login rejects incorrect credentials", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const response = await securePost("/api/auth/login")
            .send({
                identifier: username,
                password: "WrongPassword123!"
            });

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
        assert.equal(response.body.error.code, "INVALID_CREDENTIALS");
        assert.equal(response.headers["set-cookie"], undefined);

    } finally {
        await cleanupUser(username);
    }
});


// ==================================================
// Current user session
// ==================================================

test("GET /api/auth/me returns the authenticated user's profile", async () => {
    const username = uniqueUsername();

    try {
        const account = await createAccount(username);
        const cookie = await loginAndGetCookie(username);

        const response = await request(app)
            .get("/api/auth/me")
            .set("Cookie", cookie);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        assertPublicProfile(
            response.body.data.user,
            username,
            account.id
        );

    } finally {
        await cleanupUser(username);
    }
});

test("GET /api/auth/me rejects requests without a Cookie", async () => {
    const response = await request(app)
        .get("/api/auth/me");

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
});

test("GET /api/auth/me rejects an invalid JWT", async () => {
    const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "off_course_session=invalid-token");

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
});

test("GET /api/auth/me ignores another user's ID in query parameters", async () => {
    const username = uniqueUsername();
    const otherUsername = uniqueUsername();

    try {
        const account = await createAccount(username);
        const otherAccount = await createAccount(otherUsername);

        const cookie = await loginAndGetCookie(username);

        const response = await request(app)
            .get("/api/auth/me")
            .query({ userId: otherAccount.id })
            .set("Cookie", cookie);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        assertPublicProfile(
            response.body.data.user,
            username,
            account.id
        );

        assert.notEqual(
            response.body.data.user.id,
            otherAccount.id
        );

    } finally {
        await cleanupUser(otherUsername);
        await cleanupUser(username);
    }
});


// ==================================================
// Logout
// ==================================================

test("Login, logout and subsequent profile request reject the cleared session", async () => {
    const username = uniqueUsername();
    const agent = request.agent(app);

    try {
        const account = await createAccount(username);

        // Login and let the agent store the session cookie.
        const loginResponse = await agent
            .post("/api/auth/login")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assert.equal(loginResponse.status, 200);
        assertSessionCookie(loginResponse, account.id);

        // Confirm that the session works before logout.
        const profileBeforeLogout = await agent
            .get("/api/auth/me");

        assert.equal(profileBeforeLogout.status, 200);

        // Logout using the same cookie-managing agent.
        const logoutResponse = await agent
            .post("/api/auth/logout")
            .set("Origin", clientOrigin)
            .set("X-CSRF-Protection", "1");

        assert.equal(logoutResponse.status, 200);

        assert.deepEqual(logoutResponse.body, {
            success: true,
            data: {}
        });

        assertSessionCookieCleared(logoutResponse);

        // The agent must no longer be authenticated.
        const profileAfterLogout = await agent
            .get("/api/auth/me");

        assert.equal(profileAfterLogout.status, 401);
        assert.equal(profileAfterLogout.body.success, false);
        assert.equal(
            profileAfterLogout.body.error.code,
            "UNAUTHORIZED"
        );

    } finally {
        await cleanupUser(username);
    }
});

test("POST /api/auth/logout works without a Cookie", async () => {
    const response = await securePost("/api/auth/logout");

    assert.equal(response.status, 200);

    assert.deepEqual(response.body, {
        success: true,
        data: {}
    });

    assertSessionCookieCleared(response);
});

test("POST /api/auth/logout works with an expired JWT", async () => {
    const now = Math.floor(Date.now() / 1000);

    const expiredToken = jwt.sign(
        {
            sub: new mongoose.Types.ObjectId().toString(),
            iat: now - 86460,
            exp: now - 60
        },
        process.env.JWT_SECRET,
        { algorithm: "HS256" }
    );

    const response = await securePost("/api/auth/logout")
        .set("Cookie", `off_course_session=${expiredToken}`);

    assert.equal(response.status, 200);

    assert.deepEqual(response.body, {
        success: true,
        data: {}
    });

    assertSessionCookieCleared(response);
});


// ==================================================
// CORS
// ==================================================

test("CORS does not authorize external origins", async () => {
    const response = await request(app)
        .get("/api/health")
        .set("Origin", "https://untrusted.example");

    assert.equal(response.status, 200);

    assert.equal(
        response.headers["access-control-allow-origin"],
        undefined
    );

    assert.equal(
        response.headers["access-control-allow-credentials"],
        undefined
    );
});

test("CORS does not authorize external preflight requests", async () => {
    const response = await request(app)
        .options("/api/auth/login")
        .set("Origin", "https://untrusted.example")
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "x-csrf-protection");

    assert.equal(
        response.headers["access-control-allow-origin"],
        undefined
    );

    assert.equal(
        response.headers["access-control-allow-credentials"],
        undefined
    );
});

test("CORS allows authorized preflight requests with CSRF header", async () => {
    const response = await request(app)
        .options("/api/auth/login")
        .set("Origin", clientOrigin)
        .set("Access-Control-Request-Method", "POST")
        .set(
            "Access-Control-Request-Headers",
            "content-type,x-csrf-protection"
        );

    assert.equal(response.status, 204);

    assert.equal(
        response.headers["access-control-allow-origin"],
        clientOrigin
    );

    assert.equal(
        response.headers["access-control-allow-credentials"],
        "true"
    );

    assert.match(
        response.headers["access-control-allow-methods"],
        /\bPOST\b/i
    );

    assert.match(
        response.headers["access-control-allow-headers"],
        /x-csrf-protection/i
    );
});

// ==================================================
// CSRF protection
// ==================================================

function assertCsrfRejected(response) {
    assert.equal(response.status, 403);
    assert.equal(response.body.success, false);
    assert.equal(
        response.body.error.code,
        "CSRF_VALIDATION_FAILED"
    );

    assert.equal(response.headers["set-cookie"], undefined);
}

test("CSRF rejects registration without Origin", async () => {
    const username = uniqueUsername();

    try {
        const response = await request(app)
            .post("/api/auth/register")
            .set("X-CSRF-Protection", "1")
            .send(registrationData(username));

        assertCsrfRejected(response);

        assert.equal(
            await User.countDocuments({ username }),
            0
        );

    } finally {
        await cleanupUser(username);
    }
});

test("CSRF rejects registration without protection header", async () => {
    const username = uniqueUsername();

    try {
        const response = await request(app)
            .post("/api/auth/register")
            .set("Origin", clientOrigin)
            .send(registrationData(username));

        assertCsrfRejected(response);

        assert.equal(
            await User.countDocuments({ username }),
            0
        );

    } finally {
        await cleanupUser(username);
    }
});

test("CSRF rejects login from unauthorized Origin", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const response = await request(app)
            .post("/api/auth/login")
            .set("Origin", "https://untrusted.example")
            .set("X-CSRF-Protection", "1")
            .send({
                identifier: username,
                password
            });

        assertCsrfRejected(response);

    } finally {
        await cleanupUser(username);
    }
});

test("CSRF rejects login with invalid protection header", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", clientOrigin)
        .set("X-CSRF-Protection", "0")
        .send({
            identifier: uniqueUsername(),
            password
        });

    assertCsrfRejected(response);
});

test("CSRF rejects logout without protection header", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const cookie = await loginAndGetCookie(username);

        const response = await request(app)
            .post("/api/auth/logout")
            .set("Origin", clientOrigin)
            .set("Cookie", cookie);

        assertCsrfRejected(response);

        // The original session must still work.
        const profile = await request(app)
            .get("/api/auth/me")
            .set("Cookie", cookie);

        assert.equal(profile.status, 200);

    } finally {
        await cleanupUser(username);
    }
});

test("CSRF does not block GET health check", async () => {
    const response = await request(app)
        .get("/api/health");

    assert.equal(response.status, 200);
    assert.equal(response.body.status, "ok");
});

test("Malformed JSON returns a consistent validation error", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", clientOrigin)
        .set("X-CSRF-Protection", "1")
        .set("Content-Type", "application/json")
        .send('{"identifier":');

    assert.equal(response.status, 400);

    assert.deepEqual(response.body, {
        success: false,
        error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request data"
        }
    });

    assert.match(
        response.headers["content-type"],
        /application\/json/
    );
});


test("PATCH /api/users/me updates character name", async () => {
    const username = uniqueUsername();

    try {
        const account = await createAccount(username);
        const cookie = await loginAndGetCookie(username);

        const response = await securePatch("/api/users/me")
            .set("Cookie", cookie)
            .send({ characterName: "New Pirate Name" });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.user.id, account.id);
        assert.equal(
            response.body.data.user.characterName,
            "New Pirate Name"
        );

        const savedUser = await User.findById(account.id);

        assert.equal(savedUser.characterName, "New Pirate Name");

    } finally {
        await cleanupUser(username);
    }
});

test("PATCH /api/users/me rejects unauthenticated requests", async () => {
    const response = await securePatch("/api/users/me")
        .send({ characterName: "New Name" });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
});

test("PATCH /api/users/me rejects additional fields", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);
        const cookie = await loginAndGetCookie(username);

        const response = await securePatch("/api/users/me")
            .set("Cookie", cookie)
            .send({
                characterName: "New Name",
                email: "other@example.com"
            });

        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, "VALIDATION_ERROR");

        const savedUser = await User.findOne({ username });
        assert.equal(savedUser.characterName, "Captain Maya");

    } finally {
        await cleanupUser(username);
    }
});

test("PATCH /api/users/me/tutorial completes tutorial", async () => {
    const username = uniqueUsername();

    try {
        const account = await createAccount(username);
        const cookie = await loginAndGetCookie(username);

        const response = await securePatch("/api/users/me/tutorial")
            .set("Cookie", cookie)
            .send({ tutorialCompleted: true });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.user.id, account.id);
        assert.equal(
            response.body.data.user.tutorialCompleted,
            true
        );

        const savedUser = await User.findById(account.id);
        assert.equal(savedUser.tutorialCompleted, true);

    } finally {
        await cleanupUser(username);
    }
});

test("PATCH /api/users/me/tutorial allows repeated completion", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);
        const cookie = await loginAndGetCookie(username);

        const firstResponse = await securePatch(
            "/api/users/me/tutorial"
        )
            .set("Cookie", cookie)
            .send({ tutorialCompleted: true });

        const secondResponse = await securePatch(
            "/api/users/me/tutorial"
        )
            .set("Cookie", cookie)
            .send({ tutorialCompleted: true });

        assert.equal(firstResponse.status, 200);
        assert.equal(secondResponse.status, 200);
        assert.equal(
            secondResponse.body.data.user.tutorialCompleted,
            true
        );

    } finally {
        await cleanupUser(username);
    }
});

test("PATCH /api/users/me/tutorial rejects unauthenticated requests", async () => {
    const response = await securePatch(
        "/api/users/me/tutorial"
    ).send({ tutorialCompleted: true });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
});

test("PATCH /api/users/me/tutorial rejects false values", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);
        const cookie = await loginAndGetCookie(username);

        const response = await securePatch(
            "/api/users/me/tutorial"
        )
            .set("Cookie", cookie)
            .send({ tutorialCompleted: false });

        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, "VALIDATION_ERROR");

    } finally {
        await cleanupUser(username);
    }
});
