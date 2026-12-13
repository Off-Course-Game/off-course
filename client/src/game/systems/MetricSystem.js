
import { METRIC_TYPES } from "../config/hudConfig.js";

import {
    createMetricDefinitionMap,
    isValidMetricValue,
    warnInvalidMetric
} from "../utils/metricValidation.js";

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
     * Update and publish a metric.
     * Returns false when the update is rejected.
     */
    setMetric(metricId, value) {
        if (this.#destroyed) {
            return false;
        }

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

            return false;
        }

        // Avoid publishing an unchanged value.
        if (
            this.#values.has(metricId) &&
            this.#values.get(metricId) === value
        ) {
            return true;
        }

        this.#values.set(metricId, value);

        // A02 defines a dedicated event for ship readiness.
        if (metricId === "shipReady") {
            this.#emit(
                this.#gameEvents.SHIP_READY,
                { ready: value }
            );

            return true;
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

            return true;
        }

        this.#emit(
            this.#gameEvents.METRIC_CHANGED,
            { metricId, value }
        );

        return true;
    }

    /**
     * Return the last accepted value.
     * Undefined means no value has been published.
     */
    getMetric(metricId) {
        return this.#values.get(metricId);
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
