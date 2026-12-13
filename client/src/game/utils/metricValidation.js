
import { METRIC_TYPES } from "../config/hudConfig.js";

const SUPPORTED_TYPES = new Set(
    Object.values(METRIC_TYPES)
);

// These agreed counters represent inventory or counts.
const INTEGER_COUNTERS = new Set([
    "stones",
    "score",
    "planks",
    "puzzlesSolved"
]);

/**
 * Validate a single metric definition.
 */
export function isValidMetricDefinition(definition) {
    if (
        !definition ||
        typeof definition !== "object" ||
        Array.isArray(definition)
    ) {
        return false;
    }

    if (
        typeof definition.metricId !== "string" ||
        definition.metricId.trim() === "" ||
        typeof definition.label !== "string" ||
        definition.label.trim() === "" ||
        !SUPPORTED_TYPES.has(definition.type)
    ) {
        return false;
    }

    if (
        definition.unit !== undefined &&
        typeof definition.unit !== "string"
    ) {
        return false;
    }

    if (
        definition.icon !== undefined &&
        typeof definition.icon !== "string"
    ) {
        return false;
    }

    if (
        definition.order !== undefined &&
        !Number.isFinite(definition.order)
    ) {
        return false;
    }

    if (definition.type === METRIC_TYPES.PROGRESS) {
        return (
            Number.isFinite(definition.min) &&
            Number.isFinite(definition.max) &&
            definition.max > definition.min
        );
    }

    return true;
}

/**
 * Validate definitions and create a lookup map.
 */
export function createMetricDefinitionMap(definitions) {
    if (!Array.isArray(definitions)) {
        throw new TypeError(
            "Metric definitions must be an array"
        );
    }

    const definitionMap = new Map();

    for (const definition of definitions) {
        if (!isValidMetricDefinition(definition)) {
            throw new TypeError(
                "Invalid HUD metric definition"
            );
        }

        if (definitionMap.has(definition.metricId)) {
            throw new Error(
                `Duplicate metric ID: ${definition.metricId}`
            );
        }

        definitionMap.set(
            definition.metricId,
            Object.freeze({ ...definition })
        );
    }

    return definitionMap;
}

/**
 * Validate a metric value without converting or
 * modifying the original value.
 */
export function isValidMetricValue(definition, value) {
    if (!isValidMetricDefinition(definition)) {
        return false;
    }

    switch (definition.type) {
        case METRIC_TYPES.COUNTER:
            if (!Number.isFinite(value)) {
                return false;
            }

            if (INTEGER_COUNTERS.has(definition.metricId)) {
                return Number.isInteger(value) && value >= 0;
            }

            return true;

        case METRIC_TYPES.PROGRESS:
            return (
                Number.isFinite(value) &&
                value >= definition.min &&
                value <= definition.max
            );

        case METRIC_TYPES.TEXT:
            return typeof value === "string";

        case METRIC_TYPES.STATUS:
            return typeof value === "boolean";

        case METRIC_TYPES.TIMER:
            return Number.isFinite(value) && value >= 0;

        case METRIC_TYPES.COMPASS:
            return (
                Number.isFinite(value) &&
                value >= 0 &&
                value < 360
            );

        default:
            return false;
    }
}

/**
 * Report rejected data during development only.
 */
export function warnInvalidMetric(message, details) {
    if (import.meta.env?.DEV) {
        console.warn(`[HUD] ${message}`, details);
    }
}
