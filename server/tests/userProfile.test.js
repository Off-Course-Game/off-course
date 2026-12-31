
import test from "node:test";
import assert from "node:assert/strict";

import { toUserProfile } from "../src/utils/userProfile.js";

test("converts a user document into a public profile", () => {
    const user = {
        _id: "507f1f77bcf86cd799439011",
        username: "captain",
        email: "captain@example.com",
        characterName: "Captain Maya",
        tutorialCompleted: false,
        passwordHash: "secret-hash"
    };

    assert.deepEqual(toUserProfile(user), {
        id: "507f1f77bcf86cd799439011",
        username: "captain",
        email: "captain@example.com",
        characterName: "Captain Maya",
        tutorialCompleted: false
    });
});

test("supports a user object with an existing id field", () => {
    const user = {
        id: "507f1f77bcf86cd799439011",
        username: "captain",
        email: "captain@example.com",
        characterName: "Captain Maya",
        tutorialCompleted: true
    };

    assert.equal(
        toUserProfile(user).id,
        user.id
    );
});

test("rejects a user without an ID", () => {
    assert.throws(
        () => toUserProfile({ username: "captain" }),
        /User ID is required/
    );
});
