
import test from "node:test";
import assert from "node:assert/strict";
import User from "../src/models/User.js";

function createValidUser(overrides = {}) {
    return new User({
        username: "pirate123",
        passwordHash: "$2b$10$exampleHash",
        characterName: "Captain Maya",
        email: "maya@example.com",
        ...overrides
    });
}

async function expectValidationError(user, field) {
    await assert.rejects(
        user.validate(),
        (error) => {
            assert.equal(error.name, "ValidationError");
            assert.ok(error.errors[field]);
            return true;
        }
    );
}

test("User model is registered correctly", () => {
    assert.equal(User.modelName, "User");
});

test("Username is trimmed and converted to lowercase", () => {
    const user = createValidUser({
        username: "  Pirate_123  "
    });

    assert.equal(user.username, "pirate_123");
});

test("Character name is trimmed", () => {
    const user = createValidUser({
        characterName: "  Captain Maya  "
    });

    assert.equal(user.characterName, "Captain Maya");
});

test("Tutorial defaults to false", () => {
    const user = createValidUser();

    assert.equal(user.tutorialCompleted, false);
});

test("Username is required", async () => {
    const user = createValidUser({ username: undefined });

    await expectValidationError(user, "username");
});

test("Username must contain at least 3 characters", async () => {
    const user = createValidUser({ username: "ab" });

    await expectValidationError(user, "username");
});

test("Username rejects invalid characters", async () => {
    const user = createValidUser({
        username: "pirate name"
    });

    await expectValidationError(user, "username");
});

test("Username cannot exceed 30 characters", async () => {
    const user = createValidUser({
        username: "a".repeat(31)
    });

    await expectValidationError(user, "username");
});

test("Password hash is required", async () => {
    const user = createValidUser({
        passwordHash: undefined
    });

    await expectValidationError(user, "passwordHash");
});

test("Character name is required", async () => {
    const user = createValidUser({
        characterName: undefined
    });

    await expectValidationError(user, "characterName");
});

test("Character name cannot exceed 40 characters", async () => {
    const user = createValidUser({
        characterName: "A".repeat(41)
    });

    await expectValidationError(user, "characterName");
});

test("Password hash is excluded from JSON", () => {
    const user = createValidUser();

    const json = user.toJSON();

    assert.equal(json.passwordHash, undefined);
});

test("Password hash is excluded from plain objects", () => {
    const user = createValidUser();

    const object = user.toObject();

    assert.equal(object.passwordHash, undefined);
});

test("Password hash is excluded from default query selection", () => {
    assert.equal(
        User.schema.path("passwordHash").options.select,
        false
    );
});

test("Username has a unique index configured", () => {
    const indexes = User.schema.indexes();

    const usernameIndex = indexes.find(
        ([fields]) => fields.username === 1
    );

    assert.ok(usernameIndex);
    assert.equal(usernameIndex[1].unique, true);
});

test("Automatic timestamps are enabled", () => {
    assert.equal(User.schema.options.timestamps, true);
});


test("Email is trimmed and converted to lowercase", () => {
    const user = createValidUser({
        email: "  Maya@Example.COM  "
    });

    assert.equal(user.email, "maya@example.com");
});

test("Email is required", async () => {
    const user = createValidUser({
        email: undefined
    });

    await expectValidationError(user, "email");
});

test("Email rejects invalid format", async () => {
    const user = createValidUser({
        email: "invalid-email"
    });

    await expectValidationError(user, "email");
});

test("Email cannot exceed 254 characters", async () => {
    const user = createValidUser({
        email: `${"a".repeat(245)}@example.com`
    });

    await expectValidationError(user, "email");
});

test("Email has a unique index configured", () => {
    const indexes = User.schema.indexes();

    const emailIndex = indexes.find(
        ([fields]) => fields.email === 1
    );

    assert.ok(emailIndex);
    assert.equal(emailIndex[1].unique, true);
});

test("Character name counts Unicode code points", async () => {
    const validUser = createValidUser({
        characterName: "😀".repeat(40)
    });

    const invalidUser = createValidUser({
        characterName: "😀".repeat(41)
    });

    await assert.doesNotReject(() => validUser.validate());

    await expectValidationError(invalidUser, "characterName");
});