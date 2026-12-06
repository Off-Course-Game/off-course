
import mongoose from "mongoose";

import {
    FIRST_LEVEL,
    TOTAL_LEVELS
} from "../config/gameConstants.js";

import {
    isPositiveIntegrity,
    validateMetrics,
    validateProgressConsistency
} from "../utils/progressValidators.js";

const { Schema } = mongoose;

const levelResultSchema = new Schema({
    levelId: {
        type: Number,
        required: true,
        min: FIRST_LEVEL,
        max: TOTAL_LEVELS,
        validate: {
            validator: Number.isInteger,
            message: "Level ID must be an integer"
        }
    },

    completedAt: {
        type: Date,
        required: true,
        default: Date.now
    },

    metrics: {
        type: Schema.Types.Mixed,
        required: true,
        validate: {
            validator: function (metrics) {
                return validateMetrics(this.levelId, metrics);
            },
            message: "Invalid metrics for this level"
        }
    }
}, {
    _id: false,
    strict: "throw"
});

// Main schema: one progress document per user.
const gameProgressSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },

    currentLevel: {
        type: Number,
        required: true,
        default: FIRST_LEVEL,
        min: FIRST_LEVEL,
        max: TOTAL_LEVELS,
        validate: {
            validator: Number.isInteger,
            message: "Current level must be an integer"
        }
    },

    completedLevels: {
        type: [Number],
        required: true,
        default: []
    },

    // Contains only shipIntegrity.
    // It remains null until level 2 is completed successfully.
    shipState: {
        type: Schema.Types.Mixed,
        default: null,
        validate: {
            validator: function (value) {
                return value === null ||
                    (
                        value !== null &&
                        typeof value === "object" &&
                        !Array.isArray(value) &&
                        Object.keys(value).length === 1 &&
                        Object.hasOwn(value, "shipIntegrity") &&
                        isPositiveIntegrity(value.shipIntegrity)
                    );
            },
            message: "Invalid ship state"
        }
    },

    // Contains one final result for each successfully completed level.
    levelResults: {
        type: [levelResultSchema],
        required: true,
        default: []
    },

    gameCompleted: {
        type: Boolean,
        required: true,
        default: false
    }
}, {
    strict: "throw",
    timestamps: {
        createdAt: false,
        updatedAt: true
    }
});

// Checks consistency between all progress fields before validation succeeds.
gameProgressSchema.pre("validate", function () {
    const errors = validateProgressConsistency(this);

    for (const error of errors) {
        this.invalidate(error.path, error.message);
    }
});

export default mongoose.model(
    "GameProgress",
    gameProgressSchema
);
