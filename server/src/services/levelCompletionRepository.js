import { LevelCompletionError } from "./levelCompletionService.js";

// Classify known transient connection failures without exposing their details.
// A write may have happened even when the response was lost; the client must reload.
const temporaryDbErrors = new Set([
    "MongoServerSelectionError", "MongooseServerSelectionError", "MongoNetworkError",
    "MongoNetworkTimeoutError", "MongoNotConnectedError", "MongoTopologyClosedError",
    "MongoWriteConcernError"
]);

function rethrowDatabaseError(error) {
    if (temporaryDbErrors.has(error?.name)) {
        throw new LevelCompletionError("SERVICE_UNAVAILABLE", "Could not confirm progress; please reload", 503);
    }
    throw error;
}

// Accepting the model makes the persistence adapter testable without a database.
// Production always passes the existing GameProgress model.
export function createLevelCompletionRepository(GameProgress) {
    return Object.freeze({
        async findByUserId(userId) {
            try {
                return await GameProgress.findOne({ userId }).lean();
            } catch (error) {
                rethrowDatabaseError(error);
            }
        },

        async commitCompletion({ userId, levelId, progress, candidate, fields, result }) {
            // Query updates do not execute the model's document pre('validate') hook.
            // Validate the complete candidate using the existing document/schema rules.
            try {
                const document = new GameProgress(candidate);
                await document.validate();
            } catch (error) {
                if (["ValidationError", "CastError", "StrictModeError"].includes(error?.name)) {
                    throw new LevelCompletionError("PROGRESS_STATE_INVALID", "Progress is missing or inconsistent", 409);
                }
                throw error;
            }

            // No upsert. No client-controlled update operators or user identity.
            // The explicit $eq array checks the exact old prefix, not mere membership.
            try {
                return await GameProgress.findOneAndUpdate(
                    {
                        _id: progress._id,
                        userId,
                        currentLevel: levelId,
                        gameCompleted: false,
                        completedLevels: { $eq: progress.completedLevels, $ne: levelId },
                        updatedAt: progress.updatedAt
                    },
                    {
                        $set: fields,
                        $push: { completedLevels: levelId, levelResults: result }
                    },
                    {
                        returnDocument: "after",
                        upsert: false,
                        // The complete candidate was validated above. Query validators do
                        // not enforce cross-field rules and Mixed validators may have query
                        // context rather than the expected level-result subdocument context.
                        runValidators: false,
                        // Preserve the same server timestamp for completedAt and updatedAt.
                        timestamps: false
                    }
                ).lean();
            } catch (error) {
                rethrowDatabaseError(error);
            }
        }
    });
}
