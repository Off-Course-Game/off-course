import mongoose from "mongoose";

import { FIRST_LEVEL, TOTAL_LEVELS } from "../config/gameConstants.js";

import {
  isPositiveIntegrity,
  validateLevelMetrics,
  getProgressConsistencyErrors
} from "../utils/progressValidators.js";

const { Schema } = mongoose;

const gameProgressSchema = new Schema(
  {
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
      type: [
        {
          type: Number,
          min: FIRST_LEVEL,
          max: TOTAL_LEVELS,
          validate: {
            validator: Number.isInteger,
            message: "Completed level must be an integer"
          }
        }
      ],
      default: []
    },

    shipState: {
      type: {
        shipIntegrity: {
          type: Number,
          required: true,
          max: 100,
          validate: {
            validator: isPositiveIntegrity,
            message: "Invalid ship integrity"
          }
        }
      },
      default: null
    },

    levelResults: {
      type: [
        {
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
                return validateLevelMetrics(this.levelId, metrics);
              },
              message: "Invalid metrics for this level"
            }
          }
        }
      ],
      default: []
    },

    gameCompleted: {
      type: Boolean,
      required: true,
      default: false
    }
  },
  {
    strict: "throw",
    timestamps: {
      createdAt: false,
      updatedAt: true
    }
  }
);

gameProgressSchema.pre("validate", function () {
  const errors = getProgressConsistencyErrors(this);

  for (const error of errors) {
    this.invalidate(error.path, error.message);
  }
});

export default mongoose.model("GameProgress", gameProgressSchema);