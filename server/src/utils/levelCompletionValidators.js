import { FIRST_LEVEL, TOTAL_LEVELS, SHIP_STATE_LEVEL } from "../config/gameConstants.js";
import { isPositiveIntegrity, validateLevelMetrics } from "./progressValidators.js";

function isPlainObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

function hasExactKeys(value, keys) {
    return isPlainObject(value) && Object.keys(value).length === keys.length &&
        keys.every(key => Object.hasOwn(value, key));
}

// Express route parameters are strings. Only canonical decimal IDs are accepted.
export function parseCompletionLevelId(rawId) {
    if (typeof rawId !== "string" || !/^[1-9]\d*$/.test(rawId)) return null;
    const id = Number(rawId);
    return Number.isInteger(id) && id >= FIRST_LEVEL && id <= TOTAL_LEVELS ? id : null;
}

// Request validation, deliberately separate from model/document validation.
// The return shape follows the existing auth validator convention.
export function validateLevelCompletionInput(levelId, input) {
    const errors = [];
    const invalid = (field, message) => errors.push({ field, message });
    if (!Number.isInteger(levelId) || levelId < FIRST_LEVEL || levelId > TOTAL_LEVELS) {
        invalid("levelId", "Invalid level ID");
    }
    const expected = levelId === SHIP_STATE_LEVEL ? ["metrics", "shipState"] : ["metrics"];
    if (!hasExactKeys(input, expected)) {
        invalid("body", `Request must contain only: ${expected.join(", ")}`);
        return { isValid: false, errors };
    }
    if (
        !isPlainObject(input.metrics) ||
        !validateLevelMetrics(levelId, input.metrics) ||
        (
            levelId === TOTAL_LEVELS &&
            input.metrics.objectiveCompleted !== true
        )
    ) {
        invalid("metrics", "Invalid metrics for this level");
    }
    if (levelId === SHIP_STATE_LEVEL) {
        if (!hasExactKeys(input.shipState, ["shipIntegrity"]) ||
            !isPositiveIntegrity(input.shipState.shipIntegrity)) {
            invalid("shipState", "Ship state must contain only a positive shipIntegrity percentage");
        } else if (input.metrics?.shipIntegrity !== input.shipState.shipIntegrity) {
            invalid("shipState.shipIntegrity", "Ship integrity must match metrics.shipIntegrity");
        }
    }
    if (errors.length) return { isValid: false, errors };

    // Never forward the raw request body to MongoDB.
    const data = { metrics: { ...input.metrics } };
    if (levelId === SHIP_STATE_LEVEL) {
        data.shipState = { shipIntegrity: input.shipState.shipIntegrity };
    }
    return { isValid: true, data, errors: [] };
}

// Pending rule configuration is NOT a successful validation.
// This function is applied only to a new completion, not historical results.
export function validateCompletionRules(levelId, metrics, rules) {
    if (levelId === FIRST_LEVEL) {
        const minimum = rules?.level1MinimumScore;
        if (!Number.isSafeInteger(minimum) || minimum < 0) {
            return { configured: false, errors: [] };
        }
        if (metrics.score < minimum) {
            return { configured: true, errors: [{ field: "metrics.score", message: "Required score has not been reached" }] };
        }
    }
    if (
        levelId === TOTAL_LEVELS &&
        metrics?.objectiveCompleted !== true
    ) {
        return {
            configured: true,
            errors: [{
                field: "metrics.objectiveCompleted",
                message: "The final objective has not been completed"
            }]
        };
    }
    return { configured: true, errors: [] };
}
