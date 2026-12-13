
import mongoose from "mongoose";
import bcrypt from "bcrypt";

import User from "../models/User.js";
import GameProgress from "../models/GameProgress.js";

import {
    validateRegistrationInput,
    validateLoginInput
} from "../utils/authValidators.js";

// Standard service error for authentication operations.
export class AuthServiceError extends Error {
    constructor(code, message, statusCode, details) {
        super(message);

        this.name = "AuthServiceError";
        this.code = code;
        this.statusCode = statusCode;

        if (details) {
            this.details = details;
        }
    }
}

// Register a new user and initialize their game progress.
export async function registerUser(input) {

    // 1. Validate registration data.
    const validation = validateRegistrationInput(input);

    if (!validation.isValid) {
        throw new AuthServiceError(
            "VALIDATION_ERROR",
            "Invalid request data",
            400,
            validation.errors
        );
    }

    const { username, email, password, characterName } = validation.data;

    // 2. Check whether the username already exists.
    const existingUser = await User.exists({ username });

    if (existingUser) {
        throw new AuthServiceError(
            "DUPLICATE_USERNAME",
            "Username already exists",
            409
        );
    }

    // 3. Check whether the email already exists.
    const existingEmail = await User.exists({ email });

    if (existingEmail) {
        throw new AuthServiceError(
            "EMAIL_TAKEN",
            "Email already exists",
            409
        );
    }

    // 4. Hash the password.
    const passwordHash = await bcrypt.hash(password, 10);

    // 5. Start a MongoDB transaction.
    const session = await mongoose.startSession();

    let safeUser;

    try {
        await session.withTransaction(async () => {

            // 6. Create the user.
            const [user] = await User.create(
                [{
                    username,
                    email,
                    passwordHash,
                    characterName
                }],
                { session }
            );

            // 7. Initialize game progress.
            await GameProgress.create(
                [{
                    userId: user._id
                }],
                { session }
            );

            // 8. Prepare safe user data.
            safeUser = {
                id: user._id.toString(),
                username: user.username,
                email: user.email,
                characterName: user.characterName,
                tutorialCompleted: user.tutorialCompleted
            };
        });

        return safeUser;

    } catch (error) {

        // Handle duplicate registrations caused by concurrent requests.
        if (error.code === 11000) {

            if (
                error.keyPattern?.username ||
                error.keyValue?.username
            ) {
                throw new AuthServiceError(
                    "DUPLICATE_USERNAME",
                    "Username already exists",
                    409
                );
            }

            if (
                error.keyPattern?.email ||
                error.keyValue?.email
            ) {
                throw new AuthServiceError(
                    "EMAIL_TAKEN",
                    "Email already exists",
                    409
                );
            }
        }

        throw error;

    } finally {
        // Always close the session.
        await session.endSession();
    }
}

// Verify login credentials using username or email.
export async function verifyLoginCredentials(input) {

    // 1. Validate login data.
    const validation = validateLoginInput(input);

    if (!validation.isValid) {
        throw new AuthServiceError(
            "VALIDATION_ERROR",
            "Invalid request data",
            400,
            validation.errors
        );
    }

    const { identifier, password } = validation.data;

    // 2. Find user by username or email.
    const user = await User.findOne({
        $or: [
            { username: identifier },
            { email: identifier }
        ]
    }).select("+passwordHash");

    // 3. Reject missing users.
    if (!user) {
        throw new AuthServiceError(
            "INVALID_CREDENTIALS",
            "Invalid username/email or password",
            401
        );
    }

    // 4. Compare the supplied password with the stored hash.
    const passwordMatches = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!passwordMatches) {
        throw new AuthServiceError(
            "INVALID_CREDENTIALS",
            "Invalid username/email or password",
            401
        );
    }

    // 5. Return only permitted user information.
    return {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        characterName: user.characterName,
        tutorialCompleted: user.tutorialCompleted
    };
}
