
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

if (!uri) {
    throw new Error("MONGODB_TEST_URI is not configured");
}

const databaseName = new URL(uri).pathname
    .replace(/^\/+/, "")
    .split("?")[0];

if (databaseName !== "off_course_test") {
    throw new Error("Tests can only run against off_course_test");
}

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
}

before(async () => {
    await mongoose.connect(uri);
    await User.init();
    await GameProgress.init();
});

after(async () => {
    await mongoose.disconnect();
});

function uniqueUsername() {
    return `http${randomBytes(5).toString("hex")}`;
}

function registrationData(username, email = `${username}@example.com`) {
    return {
        username,
        email,
        password: "StrongPassword123!",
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

// Verify the authentication cookie and its JWT.
function assertSessionCookie(response, userId) {
    const cookies = response.headers["set-cookie"];

    assert.ok(cookies, "Set-Cookie header must exist");

    const cookie = cookies.find(value =>
        value.startsWith("off_course_session=")
    );

    assert.ok(cookie, "Session cookie must exist");

    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\/api/i);
    assert.match(cookie, /Max-Age=86400/i);

    const token = cookie
        .split(";")[0]
        .slice("off_course_session=".length);

    const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ["HS256"] }
    );

    assert.equal(decoded.sub, userId);
    assert.ok(decoded.exp > decoded.iat);
}

// 1. Registration

test("POST /api/auth/register creates account and returns session cookie", async () => {
    const username = uniqueUsername();
    const input = registrationData(username);

    try {
        const response = await request(app)
            .post("/api/auth/register")
            .send(input);

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);

        const user = response.body.data.user;

        assert.ok(user.id);
        assert.equal(user.username, username);
        assert.equal(user.email, input.email);
        assert.equal(user.characterName, input.characterName);

        assert.equal(user.password, undefined);
        assert.equal(user.passwordHash, undefined);

        assertSessionCookie(response, user.id);

    } finally {
        await cleanupUser(username);
    }
});

// 2. Duplicate username

test("POST /api/auth/register rejects duplicate username", async () => {
    const username = uniqueUsername();

    try {
        const input = registrationData(username);

        await request(app)
            .post("/api/auth/register")
            .send(input);

        const response = await request(app)
            .post("/api/auth/register")
            .send(registrationData(
                username,
                `${uniqueUsername()}@example.com`
            ));

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.error.code,
            "DUPLICATE_USERNAME"
        );

    } finally {
        await cleanupUser(username);
    }
});

// 3. Duplicate email

test("POST /api/auth/register rejects duplicate email", async () => {
    const username1 = uniqueUsername();
    const username2 = uniqueUsername();
    const email = `${uniqueUsername()}@example.com`;

    try {
        await request(app)
            .post("/api/auth/register")
            .send(registrationData(username1, email));

        const response = await request(app)
            .post("/api/auth/register")
            .send(registrationData(username2, email));

        assert.equal(response.status, 409);
        assert.equal(response.body.error.code, "EMAIL_TAKEN");

    } finally {
        await cleanupUser(username1);
        await cleanupUser(username2);
    }
});

// 4. Invalid registration

test("POST /api/auth/register rejects invalid input", async () => {
    const response = await request(app)
        .post("/api/auth/register")
        .send({
            username: "invalid",
            password: "short",
            characterName: "Captain Maya"
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
    assert.equal(
        response.body.error.code,
        "VALIDATION_ERROR"
    );
});

// 5. Login using username

test("POST /api/auth/login accepts username", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                identifier: username,
                password: "StrongPassword123!"
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.user.username, username);

        assertSessionCookie(
            response,
            response.body.data.user.id
        );

    } finally {
        await cleanupUser(username);
    }
});

// 6. Login using email

test("POST /api/auth/login accepts email", async () => {
    const username = uniqueUsername();

    try {
        const account = await createAccount(username);

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                identifier: account.email,
                password: "StrongPassword123!"
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.user.email, account.email);

        assertSessionCookie(
            response,
            response.body.data.user.id
        );

    } finally {
        await cleanupUser(username);
    }
});

// 7. Invalid credentials

test("POST /api/auth/login rejects incorrect credentials", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                identifier: username,
                password: "WrongPassword123!"
            });

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.error.code,
            "INVALID_CREDENTIALS"
        );

        assert.equal(response.headers["set-cookie"], undefined);

    } finally {
        await cleanupUser(username);
    }
});

// 8. CORS preflight

test("CORS allows the configured frontend with credentials", async () => {
    const origin = process.env.CLIENT_URL;

    assert.ok(origin, "CLIENT_URL must be configured");

    const response = await request(app)
        .options("/api/auth/login")
        .set("Origin", origin)
        .set("Access-Control-Request-Method", "POST");

    assert.equal(response.status, 204);
    assert.equal(
        response.headers["access-control-allow-origin"],
        origin
    );
    assert.equal(
        response.headers["access-control-allow-credentials"],
        "true"
    );
});
