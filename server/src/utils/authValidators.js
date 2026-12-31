import { countUnicodeCodePoints } from "./stringUtils.js";

const USERNAME_REGEX = /^[a-z0-9_-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isPlainObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        (
            Object.getPrototypeOf(value) === Object.prototype ||
            Object.getPrototypeOf(value) === null
        )
    );
}

function validateUsername(value, errors, field = "username") {
    if (typeof value !== "string") {
        errors.push({
            field,
            message: "Username must be a string"
        });
        return undefined;
    }

    const username = value.trim().toLowerCase();

    if (username.length < 3 || username.length > 30) {
        errors.push({
            field,
            message: "Username must contain 3-30 characters"
        });
        return username;
    }

    if (!USERNAME_REGEX.test(username)) {
        errors.push({
            field,
            message: "Username contains invalid characters"
        });
    }

    return username;
}

function validateEmail(value, errors, field = "email") {
    if (typeof value !== "string") {
        errors.push({
            field,
            message: "Email must be a string"
        });
        return undefined;
    }

    const email = value.trim().toLowerCase();

    if (email.length === 0) {
        errors.push({
            field,
            message: "Email is required"
        });
        return email;
    }

    if (email.length > 254) {
        errors.push({
            field,
            message: "Email cannot exceed 254 characters"
        });
        return email;
    }

    if (!EMAIL_REGEX.test(email)) {
        errors.push({
            field,
            message: "Invalid email address"
        });
    }

    return email;
}

function validateIdentifier(value, errors) {
    if (typeof value !== "string") {
        errors.push({
            field: "identifier",
            message: "Identifier must be a string"
        });
        return undefined;
    }

    const identifier = value.trim().toLowerCase();

    if (!identifier) {
        errors.push({
            field: "identifier",
            message: "Identifier is required"
        });
        return identifier;
    }

    if (identifier.includes("@")) {
        return validateEmail(identifier, errors, "identifier");
    }

    return validateUsername(identifier, errors, "identifier");
}

function validatePassword(value, errors, minimumLength) {
    if (typeof value !== "string") {
        errors.push({
            field: "password",
            message: "Password must be a string"
        });
        return undefined;
    }

    const characterCount = [...value].length;

    if (characterCount < minimumLength) {
        errors.push({
            field: "password",
            message: minimumLength === 8
                ? "Password must contain at least 8 characters"
                : "Password is required"
        });
    }

    if (Buffer.byteLength(value, "utf8") > 72) {
        errors.push({
            field: "password",
            message: "Password cannot exceed 72 bytes"
        });
    }

    return value;
}

function validateCharacterName(value, errors) {
    if (typeof value !== "string") {
        errors.push({
            field: "characterName",
            message: "Character name must be a string"
        });
        return undefined;
    }

    const characterName = value.trim();
    const length = countUnicodeCodePoints(characterName);
    if (length < 1 || length > 40) {
        errors.push({
            field: "characterName",
            message: "Character name must contain 1-40 characters"
        });
    }

    return characterName;
}

function validateRequestBody(input, allowedFields, errors) {
    if (!isPlainObject(input)) {
        errors.push({
            field: "body",
            message: "Request body must be an object"
        });
        return false;
    }

    for (const field of Object.keys(input)) {
        if (!allowedFields.includes(field)) {
            errors.push({
                field,
                message: "Unknown field"
            });
        }
    }

    return true;
}

export function validateRegistrationInput(input) {
    const errors = [];

    if (!validateRequestBody(
        input,
        ["username", "email", "password", "characterName"],
        errors
    )) {
        return { isValid: false, data: null, errors };
    }

    const data = {
        username: validateUsername(input.username, errors),
        email: validateEmail(input.email, errors),
        password: validatePassword(input.password, errors, 8),
        characterName: validateCharacterName(input.characterName, errors)
    };

    return {
        isValid: errors.length === 0,
        data: errors.length === 0 ? data : null,
        errors
    };
}

export function validateLoginInput(input) {
    const errors = [];

    if (!validateRequestBody(
        input,
        ["identifier", "password"],
        errors
    )) {
        return { isValid: false, data: null, errors };
    }

    const data = {
        identifier: validateIdentifier(input.identifier, errors),
        password: validatePassword(input.password, errors, 1)
    };

    return {
        isValid: errors.length === 0,
        data: errors.length === 0 ? data : null,
        errors
    };
}

export function validateCharacterNameUpdate(input) {
    const errors = [];

    if (!validateRequestBody(input, ["characterName"], errors)) {
        return { isValid: false, data: null, errors };
    }

    const data = {
        characterName: validateCharacterName(input.characterName, errors)
    };

    return {
        isValid: errors.length === 0,
        data: errors.length === 0 ? data : null,
        errors
    };
}

export function validateTutorialCompletionInput(input) {
    const errors = [];

    if (!validateRequestBody(input, ["tutorialCompleted"], errors)) {
        return { isValid: false, data: null, errors };
    }

    if (input.tutorialCompleted !== true) {
        errors.push({
            field: "tutorialCompleted",
            message: "Tutorial completion must be true"
        });
    }

    return {
        isValid: errors.length === 0,
        data: errors.length === 0
            ? { tutorialCompleted: true }
            : null,
        errors
    };
}