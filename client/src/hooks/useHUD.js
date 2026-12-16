import { GAME_STATES } from "../game/config/gameStates.js";
import { useSyncExternalStore } from "react";

import {
    getHudConfig,
    METRIC_TYPES
} from "../game/config/hudConfig.js";

import {
    createMetricDefinitionMap,
    isValidMetricValue,
    warnInvalidMetric
} from "../game/utils/metricValidation.js";

/**
 * Create an empty presentation state.
 */
function createEmptyState() {
    return {
        levelId: null,
        attemptId: null,
        phase: GAME_STATES.DESTROYED,
        definitions: [],
        metrics: {},
        objective: null,
        faults: [],
        interactions: [],
        configurationError: false
    };
}

/**
 * Create an attempt-aware HUD store.
 *
 * The application integration layer must connect it
 * before calling controller.loadLevel().
 */
export function createHUDStore({
    eventBus,
    gameEvents,
    controller,
    getConfig = getHudConfig,
    hudOptions = {}
}) {
    if (
        typeof eventBus?.on !== "function" ||
        typeof eventBus?.off !== "function" ||
        typeof controller?.getState !== "function" ||
        typeof getConfig !== "function"
    ) {
        throw new TypeError(
            "Invalid HUD integration dependencies"
        );
    }

    const requiredEvents = [
        "LEVEL_READY",
        "LEVEL_STARTED",
        "LEVEL_LOAD_FAILED",
        "LEVEL_DESTROYED",
        "LEVEL_COMPLETED",
        "LEVEL_FAILED",
        "GAME_PAUSED",
        "GAME_RESUMED",
        "METRIC_CHANGED",
        "OBJECTIVE_CHANGED",
        "SHIP_READY",
        "TIMER_UPDATED",
        "FAULT_CREATED",
        "FAULT_RESOLVED",
        "INTERACTION_AVAILABLE"
    ];

    if (
        !requiredEvents.every(
            name => typeof gameEvents?.[name] === "string"
        )
    ) {
        throw new TypeError(
            "Missing shared game event definitions"
        );
    }

    let snapshot = createEmptyState();
    let definitions = new Map();
    let connected = false;

    const subscribers = new Set();
    const registeredHandlers = new Map();

    function publish(nextState) {
        snapshot = nextState;

        for (const listener of [...subscribers]) {
            listener();
        }
    }

    function clearAttempt() {
        definitions = new Map();
        publish(createEmptyState());
    }

    function matchesSnapshot(event) {
        return (
            event.levelId === snapshot.levelId &&
            event.attemptId === snapshot.attemptId
        );
    }

    function prepareAttempt(event, activeState) {
        if (matchesSnapshot(event)) {
            return;
        }

        let configurationError = false;
        let metricDefinitions = [];

        try {
            definitions = createMetricDefinitionMap(
                getConfig(event.levelId, hudOptions)
            );

            metricDefinitions =
                [...definitions.values()].sort(
                    (first, second) =>
                        (first.order ?? Infinity) -
                        (second.order ?? Infinity)
                );
        } catch (error) {
            definitions = new Map();
            configurationError = true;

            warnInvalidMetric(
                "Unable to configure HUD",
                error
            );
        }

        publish({
            ...createEmptyState(),
            levelId: event.levelId,
            attemptId: event.attemptId,
            phase: activeState.state,
            definitions: metricDefinitions,
            configurationError
        });
    }

    function updateMetric(
        metricId,
        value,
        expectedType
    ) {
        if (snapshot.configurationError) {
            return;
        }

        const definition = definitions.get(metricId);

        if (
            !definition ||
            (
                expectedType !== undefined &&
                definition.type !== expectedType
            ) ||
            !isValidMetricValue(definition, value)
        ) {
            warnInvalidMetric(
                "Rejected incoming metric",
                { metricId, value }
            );

            return;
        }

        if (
            Object.hasOwn(snapshot.metrics, metricId) &&
            snapshot.metrics[metricId] === value
        ) {
            return;
        }

        publish({
            ...snapshot,
            metrics: {
                ...snapshot.metrics,
                [metricId]: value
            }
        });
    }

    function updateObjective(data) {
        if (typeof data.text !== "string") {
            warnInvalidMetric(
                "Rejected objective event",
                data
            );

            return;
        }

        if (snapshot.objective === data.text) {
            return;
        }

        publish({
            ...snapshot,
            objective: data.text
        });
    }

    function isValidId(value) {
        return (
            typeof value === "string" &&
            value.trim() !== ""
        );
    }

    function addFault(data) {
        const { faultId, faultType, message } = data;

        if (
            !isValidId(faultId) ||
            !isValidId(faultType) ||
            typeof message !== "string"
        ) {
            warnInvalidMetric(
                "Rejected fault event",
                data
            );

            return;
        }

        if (
            snapshot.faults.some(
                fault => fault.faultId === faultId
            )
        ) {
            return;
        }

        publish({
            ...snapshot,
            faults: [
                ...snapshot.faults,
                { faultId, faultType, message }
            ]
        });
    }

    function removeFault(data) {
        if (!isValidId(data.faultId)) {
            return;
        }

        const faults = snapshot.faults.filter(
            fault => fault.faultId !== data.faultId
        );

        if (faults.length !== snapshot.faults.length) {
            publish({
                ...snapshot,
                faults
            });
        }
    }

    function updateInteraction(data) {
        const {
            interactionId,
            available,
            prompt
        } = data;

        if (
            !isValidId(interactionId) ||
            typeof available !== "boolean" ||
            (available && typeof prompt !== "string") ||
            (!available && prompt !== null)
        ) {
            warnInvalidMetric(
                "Rejected interaction event",
                data
            );

            return;
        }

        const existing = snapshot.interactions.find(
            item => item.interactionId === interactionId
        );

        if (!available && !existing) {
            return;
        }

        if (available && existing?.prompt === prompt) {
            return;
        }

        const interactions =
            snapshot.interactions.filter(
                item =>
                    item.interactionId !== interactionId
            );

        if (available) {
            interactions.push({
                interactionId,
                prompt
            });
        }

        publish({
            ...snapshot,
            interactions
        });
    }

    function updatePhase(phase) {
        if (snapshot.phase === phase) {
            return;
        }

        publish({
            ...snapshot,
            phase
        });
    }

    function handleEvent(eventName, event) {
        if (
            !connected ||
            !event ||
            !Number.isInteger(event.levelId) ||
            event.levelId < 1 ||
            event.levelId > 5 ||
            !isValidId(event.attemptId) ||
            !event.data ||
            typeof event.data !== "object" ||
            Array.isArray(event.data)
        ) {
            return;
        }

        // Destruction is special: the controller may
        // already have cleared its active attempt ID.
        if (eventName === gameEvents.LEVEL_DESTROYED) {
            if (matchesSnapshot(event)) {
                clearAttempt();
            }

            return;
        }

        const activeState = controller.getState();

        // Ignore events from previous attempts.
        if (
            event.levelId !== activeState.levelId ||
            event.attemptId !== activeState.attemptId
        ) {
            return;
        }

        if (activeState.state === GAME_STATES.DESTROYED) {
            return;
        }

        prepareAttempt(event, activeState);

        const data = event.data;

        switch (eventName) {
            case gameEvents.METRIC_CHANGED: {
                const definition =
                    definitions.get(data.metricId);

                // These metrics use dedicated events.
                if (
                    data.metricId === "shipReady" ||
                    definition?.type === METRIC_TYPES.TIMER
                ) {
                    warnInvalidMetric(
                        "Incorrect metric event type",
                        data
                    );

                    return;
                }

                updateMetric(
                    data.metricId,
                    data.value
                );

                break;
            }

            case gameEvents.SHIP_READY:
                updateMetric(
                    "shipReady",
                    data.ready,
                    METRIC_TYPES.STATUS
                );
                break;

            case gameEvents.TIMER_UPDATED:
                updateMetric(
                    data.timerId,
                    data.remainingMs,
                    METRIC_TYPES.TIMER
                );

                break;

            case gameEvents.OBJECTIVE_CHANGED:
                updateObjective(data);
                break;

            case gameEvents.FAULT_CREATED:
                addFault(data);
                break;

            case gameEvents.FAULT_RESOLVED:
                removeFault(data);
                break;

            case gameEvents.INTERACTION_AVAILABLE:
                updateInteraction(data);
                break;

            case gameEvents.LEVEL_READY:
                if (data.status === GAME_STATES.READY) {
                    updatePhase(GAME_STATES.READY);
                }
                break;

            case gameEvents.LEVEL_STARTED:
                if (data.status === GAME_STATES.RUNNING) {
                    updatePhase(GAME_STATES.RUNNING);
                }
                break;

            case gameEvents.GAME_PAUSED:
                updatePhase(GAME_STATES.PAUSED);
                break;

            case gameEvents.GAME_RESUMED:
                updatePhase(GAME_STATES.RUNNING);
                break;

            case gameEvents.LEVEL_COMPLETED:
                updatePhase(GAME_STATES.COMPLETED);
                break;

            case gameEvents.LEVEL_FAILED:
                updatePhase(GAME_STATES.FAILED);
                break;

            case gameEvents.LEVEL_LOAD_FAILED:
                break;

            default:
                break;
        }
    }

    /**
     * Disconnect only this store's listeners.
     */
    function disconnect() {
        if (!connected) {
            return;
        }

        connected = false;

        for (const [
            eventName,
            handler
        ] of registeredHandlers) {
            eventBus.off(eventName, handler);
        }

        registeredHandlers.clear();
        clearAttempt();
    }

    /**
     * Register listeners before the controller loads
     * or restarts a level.
     */
    function connect() {
        if (connected) {
            return disconnect;
        }

        connected = true;

        try {
            for (const name of requiredEvents) {
                const eventName = gameEvents[name];

                const handler = event =>
                    handleEvent(eventName, event);

                eventBus.on(eventName, handler);

                registeredHandlers.set(
                    eventName,
                    handler
                );
            }
        } catch (error) {
            disconnect();
            throw error;
        }

        return disconnect;
    }

    function subscribe(listener) {
        subscribers.add(listener);

        return () => {
            subscribers.delete(listener);
        };
    }

    function getSnapshot() {
        return snapshot;
    }

    return {
        connect,
        disconnect,
        subscribe,
        getSnapshot
    };
}

/**
 * Subscribe a React component to the HUD state.
 */
export function useHUD(store) {
    return useSyncExternalStore(
        store.subscribe,
        store.getSnapshot
    );
}
