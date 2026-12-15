
import "dotenv/config";

import mongoose from "mongoose";
import bcrypt from "bcrypt";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, after, test } from "node:test";

import User from "../src/models/User.js";
import GameProgress from "../src/models/GameProgress.js";

import {
    registerUser,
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
    return `svc${randomBytes(5).toString("hex")}`;
}

function registrationData(username, email = `${username}@example.com`) {
    return {
        username,
        email,
        password: "StrongPassword123!",
        characterName: "Captain Maya"
    };
}

async function cleanupUser(username) {
    const user = await User.findOne({ username })
        .select("+passwordHash");

    if (!user) return;

    await GameProgress.deleteOne({ userId: user._id });
    await User.deleteOne({ _id: user._id });
}

function assertOneSuccessAndOneConflict(results, expectedCode) {
    const successes = results.filter(
        result => result.status === "fulfilled"
    );

    const failures = results.filter(
        result => result.status === "rejected"
    );

    assert.equal(successes.length, 1);
    assert.equal(failures.length, 1);

    const error = failures[0].reason;

    assert.ok(error instanceof AuthServiceError);
    assert.equal(error.code, expectedCode);
    assert.equal(error.statusCode, 409);
}

// 1. Successful registration

test("Registration creates user and initial game progress", async () => {
    const username = uniqueUsername();
    const input = registrationData(username);

    try {
        const result = await registerUser(input);

        assert.ok(result.id);
        assert.equal(result.username, username);
        assert.equal(result.email, input.email);
        assert.equal(result.characterName, "Captain Maya");
        assert.equal(result.tutorialCompleted, false);

        assert.equal(result.password, undefined);
        assert.equal(result.passwordHash, undefined);

        const savedUser = await User.findOne({ username })
            .select("+passwordHash");

        assert.ok(savedUser);
        assert.equal(savedUser.email, input.email);
        assert.ok(savedUser.passwordHash);
        assert.notEqual(savedUser.passwordHash, input.password);

        assert.equal(
            await bcrypt.compare(
                input.password,
                savedUser.passwordHash
            ),
            true
        );

        assert.equal(
            savedUser.toJSON().passwordHash,
            undefined
        );

        const progress = await GameProgress.findOne({
            userId: savedUser._id
        });

        assert.ok(progress);
        assert.equal(progress.currentLevel, 1);
        assert.deepEqual(progress.completedLevels, []);
        assert.deepEqual(progress.levelResults, []);
        assert.equal(progress.shipState, null);
        assert.equal(progress.gameCompleted, false);

    } finally {
        await cleanupUser(username);
    }
});

// 2. Duplicate username

test("Registration rejects duplicate username", async () => {
    const username = uniqueUsername();

    try {
        await registerUser(registrationData(username));

        await assert.rejects(
            registerUser(
                registrationData(username.toUpperCase())
            ),
            error =>
                error instanceof AuthServiceError &&
                error.code === "USERNAME_TAKEN" &&
                error.statusCode === 409
        );

    } finally {
        await cleanupUser(username);
    }
});

// 3. Duplicate email

test("Registration rejects duplicate email regardless of case", async () => {
    const username1 = uniqueUsername();
    const username2 = uniqueUsername();
    const email = `${uniqueUsername()}@example.com`;

    try {
        await registerUser(
            registrationData(username1, email)
        );

        await assert.rejects(
            registerUser(
                registrationData(username2, email.toUpperCase())
            ),
            error =>
                error instanceof AuthServiceError &&
                error.code === "EMAIL_TAKEN" &&
                error.statusCode === 409
        );

    } finally {
        await cleanupUser(username1);
        await cleanupUser(username2);
    }
});

// 4. Invalid registration data

test("Registration rejects invalid input", async () => {
    const username = uniqueUsername();

    await assert.rejects(
        registerUser({
            username,
            email: `${username}@example.com`,
            password: "short",
            characterName: "Captain Maya"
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

// 5. Transaction rollback

test("Registration rolls back user when progress creation fails", async () => {
    const username = uniqueUsername();

    const originalCreate = GameProgress.create;

    try {
        GameProgress.create = async () => {
            throw new Error("Simulated progress creation failure");
        };

        await assert.rejects(
            registerUser(registrationData(username)),
            /Simulated progress creation failure/
        );

        const userCount = await User.countDocuments({ username });

        assert.equal(userCount, 0);

    } finally {
        GameProgress.create = originalCreate;
        await cleanupUser(username);
    }
});

test("Concurrent registrations with the same username create only one account and progress", async () => {
    const username = uniqueUsername();

    const email1 = `${uniqueUsername()}@example.com`;
    const email2 = `${uniqueUsername()}@example.com`;

    try {
        const results = await Promise.allSettled([
            registerUser(registrationData(username, email1)),
            registerUser(registrationData(username, email2))
        ]);

        assertOneSuccessAndOneConflict(
            results,
            "USERNAME_TAKEN"
        );

        const users = await User.find({ username });

        assert.equal(users.length, 1);

        const progressCount = await GameProgress.countDocuments({
            userId: users[0]._id
        });

        assert.equal(progressCount, 1);

    } finally {
        await cleanupUser(username);
    }
});

test("Concurrent registrations with the same email create only one account and progress", async () => {
    const username1 = uniqueUsername();
    const username2 = uniqueUsername();
    const email = `${uniqueUsername()}@example.com`;

    try {
        const results = await Promise.allSettled([
            registerUser(registrationData(username1, email)),
            registerUser(registrationData(username2, email))
        ]);

        assertOneSuccessAndOneConflict(
            results,
            "EMAIL_TAKEN"
        );

        const users = await User.find({ email });

        assert.equal(users.length, 1);

        const progressCount = await GameProgress.countDocuments({
            userId: users[0]._id
        });

        assert.equal(progressCount, 1);

    } finally {
        await cleanupUser(username1);
        await cleanupUser(username2);
    }
});
