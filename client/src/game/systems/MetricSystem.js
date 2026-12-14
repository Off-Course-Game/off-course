
import { METRIC_TYPES } from "../config/hudConfig.js";

import {
    createMetricDefinitionMap,
    isValidMetricValue,
    warnInvalidMetric
} from "../utils/metricValidation.js";

// Presentation publication intervals, not gameplay thresholds.
const CONTINUOUS_INTERVAL_MS = 100;
const TIMER_INTERVAL_MS = 1000;

/**
 * Shared metric publishing system.
 *
 * Gameplay calculations remain the responsibility
 * of the Phaser scene.
 *
 * One instance belongs to one level attempt.
 */
export class MetricSystem {
    #levelId;
    #attemptId;
    #definitions;
    #eventBus;
    #gameEvents;

    #values = new Map();
    #publishedValues = new Map();
    #continuousState = new Map();
    #objective;
    #destroyed = false;

    constructor({
        levelId,
        attemptId,
        definitions,
        eventBus,
        gameEvents
    }) {
        if (
            !Number.isInteger(levelId) ||
            levelId < 1 ||
            levelId > 5
        ) {
            throw new RangeError("Invalid level ID");
        }

        if (
            typeof attemptId !== "string" ||
            attemptId.trim() === ""
        ) {
            throw new TypeError("Invalid attempt ID");
        }

        if (typeof eventBus?.emit !== "function") {
            throw new TypeError(
                "A shared Event Bus is required"
            );
        }

        const requiredEvents = [
            "METRIC_CHANGED",
            "OBJECTIVE_CHANGED",
            "SHIP_READY",
            "TIMER_UPDATED"
        ];

        if (
            !requiredEvents.every(
                name => typeof gameEvents?.[name] === "string"
            )
        ) {
            throw new TypeError(
                "Shared game event definitions are required"
            );
        }

        this.#levelId = levelId;
        this.#attemptId = attemptId;
        this.#definitions =
            createMetricDefinitionMap(definitions);

        this.#eventBus = eventBus;
        this.#gameEvents = gameEvents;
    }

    /**
     * Accept and publish a metric immediately, unless already published.
     * Use for initial values, discrete/critical changes and final values.
     * Returns false when the update is rejected.
     */
    setMetric(metricId, value) {
        if (this.#destroyed) {
            return false;
        }

        const definition = this.#validateMetric(metricId, value);

        if (!definition) {
            return false;
        }

        this.#values.set(metricId, value);
        this.#publishMetric(metricId, value, definition);

        return true;
    }

    /**
     * Accept a continuous metric, publishing at a limited cadence.
     * Call from the running scene using non-decreasing game time in ms.
     * No timers or deferred callbacks: the next eligible call publishes
     * the latest supplied value. Publish the final value via setMetric.
     * Returns true for accepted values, even if publication is skipped.
     */
    setContinuousMetric(metricId, value, gameTimeMs) {
        if (this.#destroyed) {
            return false;
        }

        const definition = this.#validateMetric(metricId, value);

        if (!definition) {
            return false;
        }

        const type = definition.type;

        if (
            type !== METRIC_TYPES.PROGRESS &&
            type !== METRIC_TYPES.COMPASS &&
            type !== METRIC_TYPES.TIMER
        ) {
            warnInvalidMetric(
                "Metric requires immediate publication",
                { metricId, type }
            );

            return false;
        }

        const previous =
            this.#continuousState.get(metricId);

        if (
            !Number.isFinite(gameTimeMs) ||
            gameTimeMs < 0 ||
            (
                previous &&
                gameTimeMs < previous.lastSeenMs
            )
        ) {
            warnInvalidMetric(
                "Invalid continuous metric time",
                { metricId, gameTimeMs }
            );

            return false;
        }

        const interval =
            type === METRIC_TYPES.TIMER
                ? TIMER_INTERVAL_MS
                : CONTINUOUS_INTERVAL_MS;

        this.#values.set(metricId, value);

        const eligible =
            !previous ||
            gameTimeMs - previous.lastPublishedMs >= interval;

        const changed =
            !this.#publishedValues.has(metricId) ||
            this.#publishedValues.get(metricId) !== value;

        const shouldPublish = eligible && changed;

        // Record state before emitting: the Event Bus may be synchronous.
        this.#continuousState.set(metricId, {
            lastSeenMs: gameTimeMs,

            lastPublishedMs:
                !previous || shouldPublish
                    ? gameTimeMs
                    : previous.lastPublishedMs
        });

        if (shouldPublish) {
            this.#publishMetric(
                metricId,
                value,
                definition
            );
        }

        return true;
    }

    /**
     * Return the latest accepted value, even if not yet published.
     * Undefined means no value has been accepted.
     */
    getMetric(metricId) {
        return this.#values.get(metricId);
    }

    /**
     * Validate a metric before accepting its value.
     */
    #validateMetric(metricId, value) {
        const definition =
            this.#definitions.get(metricId);

        if (
            !definition ||
            !isValidMetricValue(definition, value)
        ) {
            warnInvalidMetric(
                "Rejected metric update",
                { metricId, value }
            );

            return null;
        }

        return definition;
    }

    /**
     * Publish an accepted metric using the appropriate A02 event.
     */
    #publishMetric(metricId, value, definition) {
        // Compare with the published value, not the latest accepted value.
        // An immediate final update must not be lost after rate limiting.
        if (
            this.#publishedValues.has(metricId) &&
            this.#publishedValues.get(metricId) === value
        ) {
            return;
        }

        this.#publishedValues.set(metricId, value);

        // A02 defines a dedicated event for ship readiness.
        if (metricId === "shipReady") {
            this.#emit(
                this.#gameEvents.SHIP_READY,
                { ready: value }
            );

            return;
        }

        // Timers use their dedicated A02 event.
        if (definition.type === METRIC_TYPES.TIMER) {
            this.#emit(
                this.#gameEvents.TIMER_UPDATED,
                {
                    timerId: metricId,
                    remainingMs: value
                }
            );

            return;
        }

        this.#emit(
            this.#gameEvents.METRIC_CHANGED,
            { metricId, value }
        );
    }

    /**
     * Publish the current gameplay objective.
     */
    setObjective(text) {
        if (this.#destroyed) {
            return false;
        }

        if (typeof text !== "string") {
            warnInvalidMetric(
                "Rejected objective",
                { text }
            );

            return false;
        }

        if (text === this.#objective) {
            return true;
        }

        this.#objective = text;

        this.#emit(
            this.#gameEvents.OBJECTIVE_CHANGED,
            { text }
        );

        return true;
    }

    /**
     * Release attempt-specific state.
     * This instance must not be reused for another attempt.
     */
    destroy() {
        if (this.#destroyed) {
            return;
        }

        this.#destroyed = true;

        this.#values.clear();
        this.#publishedValues.clear();
        this.#continuousState.clear();
        this.#definitions.clear();

        this.#objective = undefined;

        this.#eventBus = null;
        this.#gameEvents = null;
    }

    /**
     * Publish an event using the agreed A02 envelope.
     */
    #emit(eventName, data) {
        this.#eventBus.emit(eventName, {
            levelId: this.#levelId,
            attemptId: this.#attemptId,
            data
        });
    }
}
