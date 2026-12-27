
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { EventEmitter } from "node:events";
import { GAME_EVENTS } from "../../game/config/gameEvents.js";
import { GAME_STATES } from "../../game/config/gameStates.js";
import { getHudConfig, METRIC_TYPES } from "../../game/config/hudConfig.js";
import { createHUDStore } from "../../hooks/useHUD.js";
import { createHUDActions } from "./createHUDActions.js";

let eventBus, active, store;

function emit(name, data = {}, attempt = active) {
    eventBus.emit(name, {
        levelId: attempt.levelId,
        attemptId: attempt.attemptId,
        data
    });
}

function load(levelId, attemptId = "attempt-1") {
    active = {
        levelId,
        attemptId,
        state: GAME_STATES.LOADING
    };
}

function transition(state, event, data = {}) {
    active = { ...active, state };
    emit(event, data);
}

function ready() {
    transition(GAME_STATES.READY, GAME_EVENTS.LEVEL_READY, {
        status: GAME_STATES.READY
    });
}

function start() {
    ready();

    transition(GAME_STATES.RUNNING, GAME_EVENTS.LEVEL_STARTED, {
        status: GAME_STATES.RUNNING
    });
}

function metric(metricId, value) {
    emit(GAME_EVENTS.METRIC_CHANGED, { metricId, value });
}

describe("B03 - HUD configuration and store", () => {

    beforeEach(() => {
        // Isolated emitter using the shared event names and envelope.
        eventBus = new EventEmitter();

        active = {
            levelId: null,
            attemptId: null,
            state: GAME_STATES.DESTROYED
        };

        store = createHUDStore({
            eventBus,
            gameEvents: GAME_EVENTS,
            controller: {
                getState: () => ({ ...active })
            },
        });

        store.connect();
    });

    afterEach(() => store.disconnect());

    it.each([
        [1, [
            "stones",
            "score",
            "chaseDirection"
        ]],
        [2, [
            "shipIntegrity",
            "waterLevel",
            "shipReady",
            "planks",
            "hasHammer",
            "repairProgress"
        ]],
        [3, [
            "shipIntegrity",
            "compassHeading",
            "cannonStatus"
        ]],
        [4, [
            "detectionStatus",
            "mapCollected"
        ]],
        [5, [
            "puzzlesSolved",
            "puzzleProgress",
            "treasureReady"
        ]]
    ])("loads Stage %i through the HUD store", (levelId, ids) => {

        load(levelId);
        ready();

        const state = store.getSnapshot();

        expect(state.configurationError).toBe(false);

        expect(
            state.definitions.map(item => item.metricId)
        ).toEqual(ids);
    });

    it("accepts the Stage 1 chase direction as a compass", () => {
        load(1);

        metric("chaseDirection", 90);

        ready();

        const state = store.getSnapshot();

        expect(state.configurationError).toBe(false);

        expect(
            state.definitions.find(
                item => item.metricId === "chaseDirection"
            )
        ).toMatchObject({
            type: METRIC_TYPES.COMPASS
        });

        expect(state.metrics.chaseDirection).toBe(90);

        expect(
            state.definitions.some(
                item => item.metricId === "chaseDistance"
            )
        ).toBe(false);
    });

    it("does not require a Stage 1 chase range", () => {
        expect(
            getHudConfig(1).map(
                item => item.metricId
            )
        ).toEqual([
            "stones",
            "score",
            "chaseDirection"
        ]);
    });
    it("receives initial and updated metrics and objectives", () => {

        load(2);

        metric("shipIntegrity", 72);

        emit(GAME_EVENTS.OBJECTIVE_CHANGED, {
            text: "Repair the ship"
        });

        start();

        expect(
            store.getSnapshot().metrics.shipIntegrity
        ).toBe(72);

        expect(
            store.getSnapshot().objective
        ).toBe("Repair the ship");

        metric("shipIntegrity", 90);

        emit(GAME_EVENTS.SHIP_READY, {
            ready: true
        });

        emit(GAME_EVENTS.OBJECTIVE_CHANGED, {
            text: "Prepare to sail"
        });

        expect(store.getSnapshot().metrics).toEqual({
            shipIntegrity: 90,
            shipReady: true
        });

        expect(
            store.getSnapshot().objective
        ).toBe("Prepare to sail");
    });

    it("creates and resolves faults", () => {

        load(2);
        start();

        const fault = {
            faultId: "hole-1",
            faultType: "HOLE",
            message: "Hull breach"
        };

        emit(GAME_EVENTS.FAULT_CREATED, fault);

        expect(
            store.getSnapshot().faults
        ).toEqual([fault]);

        emit(GAME_EVENTS.FAULT_RESOLVED, {
            faultId: fault.faultId
        });

        expect(
            store.getSnapshot().faults
        ).toEqual([]);
    });

    it("updates phase on pause and resume without losing metrics", () => {

        load(2);
        start();

        metric("shipIntegrity", 72);

        transition(
            GAME_STATES.PAUSED,
            GAME_EVENTS.GAME_PAUSED
        );

        expect(
            store.getSnapshot().phase
        ).toBe(GAME_STATES.PAUSED);

        transition(
            GAME_STATES.RUNNING,
            GAME_EVENTS.GAME_RESUMED
        );

        expect(
            store.getSnapshot().phase
        ).toBe(GAME_STATES.RUNNING);

        expect(
            store.getSnapshot().metrics.shipIntegrity
        ).toBe(72);
    });

    it("loads fresh attempt data and ignores old attempt events", () => {

        load(2);
        start();

        metric("shipIntegrity", 72);

        emit(GAME_EVENTS.OBJECTIVE_CHANGED, {
            text: "Old objective"
        });

        emit(GAME_EVENTS.FAULT_CREATED, {
            faultId: "hole-1",
            faultType: "HOLE",
            message: "Hull breach"
        });

        const previous = { ...active };

        active = {
            levelId: null,
            attemptId: null,
            state: GAME_STATES.DESTROYED
        };

        emit(
            GAME_EVENTS.LEVEL_DESTROYED,
            {},
            previous
        );

        load(2, "attempt-2");

        metric("shipIntegrity", 95);

        emit(GAME_EVENTS.OBJECTIVE_CHANGED, {
            text: "New objective"
        });

        ready();

        emit(
            GAME_EVENTS.METRIC_CHANGED,
            {
                metricId: "shipIntegrity",
                value: 10
            },
            previous
        );

        expect(store.getSnapshot()).toMatchObject({
            attemptId: "attempt-2",
            phase: GAME_STATES.READY,
            metrics: {
                shipIntegrity: 95
            },
            objective: "New objective",
            faults: []
        });
    });
    it("shows and clears the dropped map alert", () => {
        load(1);
        ready();

        const alert = {
            faultId: "town-map-dropped",
            faultType: "MAP_DROPPED",
            message: "The map has dropped!"
        };

        emit(GAME_EVENTS.FAULT_CREATED, alert);

        expect(store.getSnapshot().faults).toEqual([
            alert
        ]);

        // Repeating the same alert must not create
        // duplicate messages in the HUD.
        emit(GAME_EVENTS.FAULT_CREATED, alert);

        expect(store.getSnapshot().faults).toHaveLength(1);

        // Collecting the map clears the alert.
        emit(GAME_EVENTS.FAULT_RESOLVED, {
            faultId: "town-map-dropped"
        });

        expect(store.getSnapshot().faults).toEqual([]);
    });
});

describe("B03 - HUD action adapter", () => {

    it("delegates pause, resume and menu actions to their owners", async () => {

        const paused = {
            ok: true,
            state: GAME_STATES.PAUSED,
            levelId: 2,
            attemptId: "attempt-1"
        };

        const resumed = {
            ...paused,
            state: GAME_STATES.RUNNING
        };

        const controller = {
            pauseLevel: vi.fn().mockResolvedValue(paused),
            resumeLevel: vi.fn().mockResolvedValue(resumed),
            destroyLevel: vi.fn()
        };

        const openInfo = vi.fn();
        const openSettings = vi.fn();
        const openExitConfirmation = vi.fn();

        const actions = createHUDActions({
            controller,
            openInfo,
            openSettings,
            openExitConfirmation
        });

        expect(await actions.pause()).toEqual(paused);

        expect(
            controller.pauseLevel
        ).toHaveBeenCalledTimes(1);

        expect(await actions.resume()).toEqual(resumed);

        expect(
            controller.resumeLevel
        ).toHaveBeenCalledTimes(1);

        actions.info();
        actions.settings();
        actions.exit();

        expect(openInfo).toHaveBeenCalledTimes(1);

        expect(openSettings).toHaveBeenCalledTimes(1);

        expect(
            openExitConfirmation
        ).toHaveBeenCalledTimes(1);

        expect(
            controller.destroyLevel
        ).not.toHaveBeenCalled();
    });
});
