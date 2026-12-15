
import User from "../models/User.js";
import { toUserProfile } from "../utils/userProfile.js";

import {
    validateCharacterNameUpdate,
    validateTutorialCompletionInput
} from "../utils/authValidators.js";

export class UserServiceError extends Error {
    constructor(code, message, statusCode, details) {
        super(message);
        this.name = "UserServiceError";
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
    }
}

function validateInput(validation) {
    if (!validation.isValid) {
        throw new UserServiceError(
            "VALIDATION_ERROR",
            "Invalid request data",
            400,
            validation.errors
        );
    }

    return validation.data;
}

async function updateUser(userId, fields) {
    const user = await User.findByIdAndUpdate(
        userId,
        { $set: fields },
        {
            returnDocument: "after",
            runValidators: true
        }
    )
        .select("username email characterName tutorialCompleted")
        .lean();

    if (!user) {
        throw new UserServiceError(
            "UNAUTHORIZED",
            "Authentication is required",
            401
        );
    }

    return toUserProfile(user);
}

export async function updateCharacterName(userId, input) {
    const data = validateInput(
        validateCharacterNameUpdate(input)
    );

    return updateUser(userId, data);
}

export async function completeTutorial(userId, input) {
    const data = validateInput(
        validateTutorialCompletionInput(input)
    );

    return updateUser(userId, data);
}
