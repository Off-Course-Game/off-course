
import "dotenv/config";

import mongoose from "mongoose";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, after, test } from "node:test";

import User from "../src/models/User.js";
import GameProgress from "../src/models/GameProgress.js";

import {
    registerUser,
    verifyLoginCredentials,
    AuthServiceError
} from "../src/services/authService.js";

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

before(async () => {
    await mongoose.connect(uri);
    await User.init();
    await GameProgress.init();
});

after(async () => {
    await mongoose.disconnect();
});

function uniqueUsername() {
    return `login${randomBytes(5).toString("hex")}`;
}

const password = "StrongPassword123!";

async function createAccount(username) {
    const email = `${username}@example.com`;

    await registerUser({
        username,
        email,
        password,
        characterName: "Captain Maya"
    });

    return email;
}

async function cleanupUser(username) {
    const user = await User.findOne({ username });

    if (!user) return;

    await GameProgress.deleteOne({ userId: user._id });
    await User.deleteOne({ _id: user._id });
}

async function captureError(operation) {
    try {
        await operation();
    } catch (error) {
        return error;
    }

    assert.fail("Expected operation to fail");
}

// 1. Login using username

test("Login accepts correct username and password", async () => {
    const username = uniqueUsername();

    try {
        const email = await createAccount(username);

        const user = await verifyLoginCredentials({
            identifier: username,
            password
        });

        assert.ok(user.id);
        assert.equal(user.username, username);
        assert.equal(user.email, email);
        assert.equal(user.characterName, "Captain Maya");
        assert.equal(user.tutorialCompleted, false);

        assert.equal(user.password, undefined);
        assert.equal(user.passwordHash, undefined);

    } finally {
        await cleanupUser(username);
    }
});

// 2. Login using email

test("Login accepts correct email and password", async () => {
    const username = uniqueUsername();

    try {
        const email = await createAccount(username);

        const user = await verifyLoginCredentials({
            identifier: email,
            password
        });

        assert.ok(user.id);
        assert.equal(user.username, username);
        assert.equal(user.email, email);
        assert.equal(user.characterName, "Captain Maya");

        assert.equal(user.password, undefined);
        assert.equal(user.passwordHash, undefined);

    } finally {
        await cleanupUser(username);
    }
});

// 3. Email login is case-insensitive

test("Login accepts email regardless of letter case", async () => {
    const username = uniqueUsername();

    try {
        const email = await createAccount(username);

        const user = await verifyLoginCredentials({
            identifier: email.toUpperCase(),
            password
        });

        assert.equal(user.username, username);
        assert.equal(user.email, email);

    } finally {
        await cleanupUser(username);
    }
});

// 4. Incorrect password

test("Login rejects incorrect password", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        await assert.rejects(
            verifyLoginCredentials({
                identifier: username,
                password: "WrongPassword123!"
            }),
            error =>
                error instanceof AuthServiceError &&
                error.code === "INVALID_CREDENTIALS" &&
                error.statusCode === 401
        );

    } finally {
        await cleanupUser(username);
    }
});

// 5. Unknown user and incorrect password return same error

test("Login returns identical errors for unknown user and wrong password", async () => {
    const username = uniqueUsername();

    try {
        await createAccount(username);

        const wrongPasswordError = await captureError(() =>
            verifyLoginCredentials({
                identifier: username,
                password: "WrongPassword123!"
            })
        );

        const unknownUserError = await captureError(() =>
            verifyLoginCredentials({
                identifier: uniqueUsername(),
                password
            })
        );

        assert.ok(wrongPasswordError instanceof AuthServiceError);
        assert.ok(unknownUserError instanceof AuthServiceError);

        assert.deepEqual(
            {
                code: wrongPasswordError.code,
                statusCode: wrongPasswordError.statusCode,
                message: wrongPasswordError.message
            },
            {
                code: unknownUserError.code,
                statusCode: unknownUserError.statusCode,
                message: unknownUserError.message
            }
        );

    } finally {
        await cleanupUser(username);
    }
});

// 6. Invalid login input

test("Login rejects invalid input", async () => {
    const username = uniqueUsername();

    await assert.rejects(
        verifyLoginCredentials({
            identifier: username,
            password: ""
        }),
        error =>
            error instanceof AuthServiceError &&
            error.code === "VALIDATION_ERROR" &&
            error.statusCode === 400
    );

    assert.equal(
        await User.countDocuments({ username }),
        0
    );
});
