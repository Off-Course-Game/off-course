
import "dotenv/config";

import mongoose from "mongoose";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, after, test } from "node:test";

import User from "../src/models/User.js";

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

    // Create the unique username index before testing.
    await User.init();
});

after(async () => {
    await mongoose.disconnect();
});

function createUsername() {
    return `d02${randomBytes(5).toString("hex")}`;
}

function createUserData(username, email = `${username}@example.com`) {
    return {
        username,
        email,
        passwordHash: "test-hash-only",
        characterName: "Captain Test"
    };
}

test("User saves and retrieves a document from MongoDB", async () => {
    const username = createUsername();

    try {
        const createdUser = await User.create(
            createUserData(username)
        );

        const savedUser = await User.findOne({ username });

        assert.ok(savedUser);
        assert.equal(savedUser.username, username);
        assert.equal(savedUser.characterName, "Captain Test");
        assert.equal(savedUser.tutorialCompleted, false);
        assert.ok(savedUser.createdAt instanceof Date);
        assert.equal(savedUser.passwordHash, undefined);
        assert.equal(savedUser.email, `${username}@example.com`);

    } finally {
        await User.deleteOne({ username });
    }
});

test("User prevents duplicate usernames regardless of case", async () => {
    const username = createUsername();

    try {
        await User.create(createUserData(username));

        await assert.rejects(
            User.create(
                createUserData(username.toUpperCase())
            ),
            error => error.code === 11000
        );

    } finally {
        await User.deleteOne({ username });
    }
});

test("Password hash can be explicitly selected for authentication", async () => {
    const username = createUsername();

    try {
        await User.create(createUserData(username));

        const normalQuery = await User.findOne({ username });

        assert.equal(normalQuery.passwordHash, undefined);

        const authenticationQuery = await User
            .findOne({ username })
            .select("+passwordHash");

        assert.ok(authenticationQuery);
        assert.equal(
            authenticationQuery.passwordHash,
            "test-hash-only"
        );

        // Even explicitly selected hashes must not appear in JSON.
        assert.equal(
            authenticationQuery.toJSON().passwordHash,
            undefined
        );

    } finally {
        await User.deleteOne({ username });
    }
});


test("User prevents duplicate emails regardless of case", async () => {
    const username1 = createUsername();
    const username2 = createUsername();
    const email = `${createUsername()}@example.com`;

    try {
        await User.create(
            createUserData(username1, email)
        );

        await assert.rejects(
            User.create(
                createUserData(username2, email.toUpperCase())
            ),
            error =>
                error.code === 11000 &&
                error.keyPattern?.email === 1
        );

    } finally {
        await User.deleteMany({
            username: { $in: [username1, username2] }
        });
    }
});
