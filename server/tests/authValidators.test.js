
import test from "node:test";
import assert from "node:assert/strict";

import {
    validateCharacterNameUpdate,
    validateTutorialCompletionInput,
    validateRegistrationInput,
    validateLoginInput
} from "../src/utils/authValidators.js";

function validRegistration(overrides = {}) {
    return {
        username: "Pirate_123",
        password: "StrongPass123",
        characterName: "Captain Maya",
        email: "maya@example.com",
        ...overrides
    };
}

function validLogin(overrides = {}) {
    return {
        identifier: "maya@example.com",
        password: "StrongPass123",
        ...overrides
    };
}

function assertInvalid(result, field) {
    assert.equal(result.isValid, false);
    assert.equal(result.data, null);

    assert.ok(
        result.errors.some(error => error.field === field),
        `Expected validation error for ${field}`
    );
}

// REGISTRATION TESTS

test("Registration accepts valid input", () => {
    const result = validateRegistrationInput(validRegistration());
    assert.equal(result.isValid, true);
    assert.equal(result.errors.length, 0);
});

test("Registration normalizes username, email and character name", () => {
    const result = validateRegistrationInput(validRegistration({
        username: "  PIRATE_123  ",
        email: "  MAYA@Example.COM  ",
        characterName: "  Captain Maya  "
    }));

    assert.equal(result.data.username, "pirate_123");
    assert.equal(result.data.email, "maya@example.com");
    assert.equal(result.data.characterName, "Captain Maya");
});

test("Registration does not modify password", () => {
    const password = "  My Password  ";
    const result = validateRegistrationInput(validRegistration({ password }));
    assert.equal(result.data.password, password);
});

test("Registration accepts username boundaries", () => {
    for (const username of ["abc", "a".repeat(30)]) {
        const result = validateRegistrationInput(validRegistration({ username }));
        assert.equal(result.isValid, true);
    }
});

test("Registration rejects username shorter than 3 characters", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ username: "ab" })),
        "username"
    );
});

test("Registration rejects username longer than 30 characters", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ username: "a".repeat(31) })),
        "username"
    );
});

test("Registration rejects invalid username characters", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ username: "pirate@123" })),
        "username"
    );
});

test("Registration rejects non-string username", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ username: 123 })),
        "username"
    );
});

test("Registration requires password with at least 8 characters", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ password: "1234567" })),
        "password"
    );
});

test("Registration rejects non-string password", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ password: 12345678 })),
        "password"
    );
});

test("Registration accepts exactly 72 UTF-8 password bytes", () => {
    const password = "😀".repeat(18);
    assert.equal(Buffer.byteLength(password, "utf8"), 72);

    const result = validateRegistrationInput(validRegistration({ password }));
    assert.equal(result.isValid, true);
});

test("Registration rejects passwords exceeding 72 UTF-8 bytes", () => {
    const password = "😀".repeat(19);
    assert.equal(Buffer.byteLength(password, "utf8"), 76);

    assertInvalid(
        validateRegistrationInput(validRegistration({ password })),
        "password"
    );
});

test("Registration accepts character names at length boundaries", () => {
    for (const characterName of ["A", "A".repeat(40)]) {
        const result = validateRegistrationInput(
            validRegistration({ characterName })
        );
        assert.equal(result.isValid, true);
    }
});

test("Registration rejects empty character name after trimming", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ characterName: "   " })),
        "characterName"
    );
});

test("Registration rejects character name longer than 40 characters", () => {
    assertInvalid(
        validateRegistrationInput(
            validRegistration({ characterName: "A".repeat(41) })
        ),
        "characterName"
    );
});

test("Registration rejects non-string character name", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ characterName: 123 })),
        "characterName"
    );
});

test("Registration rejects unknown fields", () => {
    const result = validateRegistrationInput({
        ...validRegistration(),
        passwordHash: "fake-hash",
        tutorialCompleted: true
    });

    assertInvalid(result, "passwordHash");
    assertInvalid(result, "tutorialCompleted");
});

test("Registration rejects non-object request bodies", () => {
    for (const body of [null, [], "invalid", 123]) {
        assertInvalid(validateRegistrationInput(body), "body");
    }
});

// LOGIN TESTS

test("Login accepts valid credentials", () => {
    const result = validateLoginInput(validLogin());
    assert.equal(result.isValid, true);
    assert.equal(result.errors.length, 0);
});

test("Login normalizes username identifier", () => {
    const result = validateLoginInput(
        validLogin({ identifier: "  PIRATE_123 " })
    );

    assert.equal(result.data.identifier, "pirate_123");
});

test("Login accepts and normalizes email identifier", () => {
    const result = validateLoginInput(
        validLogin({ identifier: "  MAYA@Example.COM " })
    );

    assert.equal(result.isValid, true);
    assert.equal(result.data.identifier, "maya@example.com");
});

test("Login does not modify password", () => {
    const password = "  My Password  ";
    const result = validateLoginInput(validLogin({ password }));
    assert.equal(result.data.password, password);
});

test("Login accepts a one-character password", () => {
    const result = validateLoginInput(validLogin({ password: "x" }));
    assert.equal(result.isValid, true);
});

test("Login rejects empty password", () => {
    assertInvalid(
        validateLoginInput(validLogin({ password: "" })),
        "password"
    );
});

test("Login rejects password exceeding 72 UTF-8 bytes", () => {
    assertInvalid(
        validateLoginInput(validLogin({ password: "😀".repeat(19) })),
        "password"
    );
});

test("Login rejects unknown fields", () => {
    assertInvalid(
        validateLoginInput({
            ...validLogin(),
            characterName: "Captain Maya"
        }),
        "characterName"
    );
});

test("Login rejects invalid username identifier", () => {
    assertInvalid(
        validateLoginInput(validLogin({ identifier: "bad username" })),
        "identifier"
    );
});

test("Login rejects malformed email identifier", () => {
    assertInvalid(
        validateLoginInput(validLogin({ identifier: "maya@invalid" })),
        "identifier"
    );
});

test("Login rejects non-string identifier", () => {
    assertInvalid(
        validateLoginInput(validLogin({ identifier: 123 })),
        "identifier"
    );
});

test("Login rejects non-object request bodies", () => {
    for (const body of [null, [], "invalid", 123]) {
        assertInvalid(validateLoginInput(body), "body");
    }
});

test("Registration requires email", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ email: undefined })),
        "email"
    );
});

test("Registration rejects invalid email", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ email: "invalid-email" })),
        "email"
    );
});

test("Registration rejects email longer than 254 characters", () => {
    const email = `${"a".repeat(243)}@example.com`;

    assert.equal(email.length, 255);

    assertInvalid(
        validateRegistrationInput(validRegistration({ email })),
        "email"
    );
});

test("Registration rejects non-string email", () => {
    assertInvalid(
        validateRegistrationInput(validRegistration({ email: 123 })),
        "email"
    );
});

test("Registration accepts email with exactly 254 characters", () => {
    const email = `${"a".repeat(242)}@example.com`;

    assert.equal(email.length, 254);

    const result = validateRegistrationInput(validRegistration({ email }));

    assert.equal(result.isValid, true);
});

test("Registration counts Unicode code points in character name", () => {
    const valid = validateRegistrationInput(
        validRegistration({ characterName: "😀".repeat(40) })
    );

    const invalid = validateRegistrationInput(
        validRegistration({ characterName: "😀".repeat(41) })
    );

    assert.equal(valid.isValid, true);
    assert.equal(invalid.isValid, false);
});

// PROFILE UPDATE TESTS

test("Character name update accepts valid input", () => {
    const result = validateCharacterNameUpdate({
        characterName: "New Captain"
    });

    assert.equal(result.isValid, true);
    assert.equal(result.data.characterName, "New Captain");
});

test("Character name update rejects empty names", () => {
    assertInvalid(
        validateCharacterNameUpdate({ characterName: "   " }),
        "characterName"
    );
});

test("Character name update rejects names longer than 40 characters", () => {
    assertInvalid(
        validateCharacterNameUpdate({
            characterName: "A".repeat(41)
        }),
        "characterName"
    );
});

test("Character name update rejects additional fields", () => {
    assertInvalid(
        validateCharacterNameUpdate({
            characterName: "Captain",
            email: "other@example.com"
        }),
        "email"
    );
});

test("Tutorial completion accepts true", () => {
    const result = validateTutorialCompletionInput({
        tutorialCompleted: true
    });

    assert.equal(result.isValid, true);
    assert.deepEqual(result.data, {
        tutorialCompleted: true
    });
});

test("Tutorial completion rejects false", () => {
    assertInvalid(
        validateTutorialCompletionInput({
            tutorialCompleted: false
        }),
        "tutorialCompleted"
    );
});

test("Tutorial completion rejects additional fields", () => {
    assertInvalid(
        validateTutorialCompletionInput({
            tutorialCompleted: true,
            username: "another-user"
        }),
        "username"
    );
});
