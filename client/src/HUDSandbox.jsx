import { GAME_STATES } from "./game/config/gameStates.js";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthProvider.jsx";
import { createApiClient } from "./services/apiClient.js";
import { createAuthService } from "./services/authService.js";
import GameMenuLayer from "./components/menus/GameMenuLayer.jsx";
import { createHUDStore, useHUD } from "./hooks/useHUD.js";
import { getHudConfig, METRIC_TYPES } from "./game/config/hudConfig.js";
import { MetricSystem } from "./game/systems/MetricSystem.js";
import "./index.css";

// Development fixtures only. Not gameplay defaults or approved thresholds.
// These are the original V2 visual preview values.
const PREVIEWS = [
    {
        id: 1, name: "Pursuit",
        objective: "Catch the fleeing pirates and recover the stolen map fragment.",
        metrics: { stones: 12, score: 450, chaseDirection: 90 },
        faults: [["Pirates are getting away!", "PREVIEW_WARNING"]]
    },
    {
        id: 2, name: "Ship Repair",
        objective: "Repair the ship and prepare it for departure.",
        metrics: {
            shipIntegrity: 72, waterLevel: 36, shipReady: false,
            planks: 12, hasHammer: true, repairProgress: 60
        },
        faults: [["Hull breach", "HOLE"], ["Water rising", "PREVIEW_WARNING"]]
    },
    {
        id: 3, name: "Sailing",
        objective: "Navigate safely across the sea and reach the island.",
        metrics: { shipIntegrity: 85, compassHeading: 45, cannonStatus: "Ready" },
        faults: [["Obstacle ahead!", "PREVIEW_WARNING"]]
    },
    {
        id: 4, name: "Map Retrieval",
        objective: "Infiltrate the fortress and collect the missing map fragment.",
        metrics: { detectionStatus: "Hidden", mapCollected: false },
        faults: []
    },
    {
        id: 5, name: "Treasure & Riddles",
        objective: "Solve the riddles and reach the hidden treasure.",
        metrics: { puzzlesSolved: 3, puzzleProgress: 60, treasureReady: false },
        faults: []
    }
];

// Isolated mock adapter for the pre-integration branch. Never imported by App.
// Replace mock events with shared GAME_EVENTS in an integrated test when available.
const MOCK_EVENTS = Object.fromEntries([
    "LEVEL_READY", "LEVEL_STARTED", "LEVEL_LOAD_FAILED", "LEVEL_DESTROYED",
    "LEVEL_COMPLETED", "LEVEL_FAILED", "GAME_PAUSED", "GAME_RESUMED",
    "METRIC_CHANGED", "OBJECTIVE_CHANGED", "SHIP_READY", "TIMER_UPDATED",
    "FAULT_CREATED", "FAULT_RESOLVED", "INTERACTION_AVAILABLE"
].map(name => [name, name]));

function createMockBus() {
    const listeners = new Map();
    return {
        on(name, callback) {
            if (!listeners.has(name)) listeners.set(name, new Set());
            listeners.get(name).add(callback);
        },
        off(name, callback) {
            listeners.get(name)?.delete(callback);
        },
        emit(name, payload) {
            for (const callback of [...(listeners.get(name) ?? [])]) callback(payload);
        }
    };
}

function createPreviewHarness() {
    const eventBus = createMockBus();
    let current = { levelId: null, attemptId: null, state: GAME_STATES.DESTROYED };
    let previous = null;
    let sequence = 0;
    let faultSequence = 0;
    let metricSystem = null;
    const getPreviewConfig = levelId => getHudConfig(levelId);
    const controller = {
        getState: () => ({ ...current }),

        async pauseLevel() {
            if (current.state !== GAME_STATES.RUNNING) {
                return { ok: false, code: "INVALID_STATE" };
            }
            transition(GAME_STATES.PAUSED, "GAME_PAUSED");
            return { ok: true };
        },

        async resumeLevel() {
            if (current.state !== GAME_STATES.PAUSED) {
                return { ok: false, code: "INVALID_STATE" };
            }
            transition(GAME_STATES.RUNNING, "GAME_RESUMED");
            return { ok: true };
        },

        async restartLevel() {
            if (current.levelId === null) {
                return { ok: false, code: "NO_ACTIVE_LEVEL" };
            }
            const levelId = current.levelId;
            load(levelId, false, false);
            return { ok: true, levelId, attemptId: current.attemptId };
        },

        async destroyLevel() {
            destroy();
            return { ok: true };
        }
    };
    const store = createHUDStore({
        eventBus,
        gameEvents: MOCK_EVENTS,
        controller,
        // Only this development harness supplies the illustrative chase range.
        getConfig: getPreviewConfig
    });

    function emit(name, data = {}, attempt = current) {
        eventBus.emit(MOCK_EVENTS[name], {
            levelId: attempt.levelId,
            attemptId: attempt.attemptId,
            data
        });
    }

    function destroy() {
        metricSystem?.destroy();
        metricSystem = null;
        if (current.attemptId === null) return;
        previous = { ...current };
        current = { levelId: null, attemptId: null, state: GAME_STATES.DESTROYED };
        emit("LEVEL_DESTROYED", {}, previous);
    }

    function transition(state, event, data = {}) {
        current = { ...current, state };
        emit(event, data);
    }

    // Bypass the publisher only to test receiver-side rejection.
    function sendRawMetric(definition, value) {
        if (definition.metricId === "shipReady") {
            emit("SHIP_READY", { ready: value });
        } else if (definition.type === METRIC_TYPES.TIMER) {
            emit("TIMER_UPDATED", { timerId: definition.metricId, remainingMs: value });
        } else {
            emit("METRIC_CHANGED", { metricId: definition.metricId, value });
        }
    }

    function addFault(message, faultType = "PREVIEW_WARNING") {
        emit("FAULT_CREATED", { faultId: `preview-fault-${++faultSequence}`, faultType, message });
    }

    function startPreview() {
        if (current.state !== GAME_STATES.READY) return false;
        transition(GAME_STATES.RUNNING, "LEVEL_STARTED", { status: GAME_STATES.RUNNING });
        const preview = PREVIEWS.find(item => item.id === current.levelId);
        if (preview) {
            for (const [message, faultType] of preview.faults) addFault(message, faultType);
        }
        return true;
    }

    function load(levelId, missing = false, startImmediately = true) {
        const preview = PREVIEWS.find(item => item.id === levelId);
        if (!preview) return;
        destroy();
        current = { levelId, attemptId: `preview-${++sequence}`, state: GAME_STATES.LOADING };
        const definitions = getPreviewConfig(levelId);
        metricSystem = new MetricSystem({
            levelId,
            attemptId: current.attemptId,
            definitions,
            eventBus,
            gameEvents: MOCK_EVENTS
        });
        metricSystem.setObjective(preview.objective);
        if (!missing) {
            for (const definition of definitions) {
                if (Object.hasOwn(preview.metrics, definition.metricId)) {
                    metricSystem.setMetric(definition.metricId, preview.metrics[definition.metricId]);
                }
            }
        }
        transition(GAME_STATES.READY, "LEVEL_READY", { status: GAME_STATES.READY });
        if (startImmediately) startPreview();
        return { ...current };
    }

    return {
        store, controller, start: startPreview, load, destroy,
        update(definition, value) {
            if (current.state === GAME_STATES.RUNNING) metricSystem?.setMetric(definition.metricId, value);
        },
        addFault(message) {
            if (current.state === GAME_STATES.RUNNING) addFault(message);
        },
        resolveFault(faultId) {
            if (current.state === GAME_STATES.RUNNING) emit("FAULT_RESOLVED", { faultId });
        },
        testInvalid() {
            const definition = store.getSnapshot().definitions.find(item =>
                item.type === METRIC_TYPES.PROGRESS || item.type === METRIC_TYPES.COUNTER ||
                item.type === METRIC_TYPES.TEXT);
            if (!definition || current.state !== GAME_STATES.RUNNING) return false;
            const before = store.getSnapshot();
            const invalid = definition.type === METRIC_TYPES.TEXT ? 123 : "invalid-preview-value";
            const lastValue = metricSystem.getMetric(definition.metricId);
            const rejected = metricSystem.setMetric(definition.metricId, invalid) === false;
            const publisherPreserved = metricSystem.getMetric(definition.metricId) === lastValue &&
                store.getSnapshot() === before;
            sendRawMetric(definition, invalid);
            return rejected && publisherPreserved && store.getSnapshot() === before;
        },
        testStale() {
            if (!previous || current.attemptId === null) return null;
            const before = store.getSnapshot();
            emit("OBJECTIVE_CHANGED", { text: "STALE EVENT - MUST NOT APPEAR" }, previous);
            return store.getSnapshot() === before;
        }
    };
}

// Isolated development check: real publisher and store,
// synthetic metrics and game time.
function testContinuousPublishing() {
    const eventBus = createMockBus();

    const active = {
        levelId: 1,
        attemptId: "rate-test",
        state: GAME_STATES.RUNNING
    };

    // Test-only metrics, independent of level configuration.
    const definitions = [
        {
            metricId: "testProgress",
            label: "Test Progress",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100
        },
        {
            metricId: "testTimer",
            label: "Test Timer",
            type: METRIC_TYPES.TIMER
        }
    ];

    const store = createHUDStore({
        eventBus,
        gameEvents: MOCK_EVENTS,
        controller: {
            getState: () => ({ ...active })
        },
        getConfig: () => definitions
    });

    const system = new MetricSystem({
        levelId: active.levelId,
        attemptId: active.attemptId,
        definitions,
        eventBus,
        gameEvents: MOCK_EVENTS
    });

    let metricEvents = 0;
    let timerEvents = 0;

    const countMetric = event => {
        if (event.data.metricId === "testProgress") {
            metricEvents++;
        }
    };

    const countTimer = event => {
        if (event.data.timerId === "testTimer") {
            timerEvents++;
        }
    };

    const disconnect = store.connect();

    eventBus.on(MOCK_EVENTS.METRIC_CHANGED, countMetric);
    eventBus.on(MOCK_EVENTS.TIMER_UPDATED, countTimer);

    try {
        let accepted = true;

        for (let i = 0; i < 100; i++) {
            const timeMs = i * 10;

            if (!system.setContinuousMetric(
                "testProgress",
                i,
                timeMs
            )) {
                accepted = false;
            }

            if (!system.setContinuousMetric(
                "testTimer",
                5000 - timeMs,
                timeMs
            )) {
                accepted = false;
            }
        }

        const ratePassed =
            accepted &&
            metricEvents === 10 &&
            timerEvents === 1 &&
            system.getMetric("testProgress") === 99 &&
            store.getSnapshot().metrics.testProgress === 90 &&
            system.getMetric("testTimer") === 4010 &&
            store.getSnapshot().metrics.testTimer === 5000;

        const rateMessage =
            `${metricEvents}/100 metric events, ` +
            `${timerEvents}/100 timer events`;

        const finalAccepted =
            system.setMetric("testProgress", 99) &&
            system.setMetric("testTimer", 4010);

        const finalPassed =
            finalAccepted &&
            metricEvents === 11 &&
            timerEvents === 2 &&
            store.getSnapshot().metrics.testProgress === 99 &&
            store.getSnapshot().metrics.testTimer === 4010;

        system.setMetric("testProgress", 99);

        const duplicatePassed = metricEvents === 11;

        const invalidTimePassed =
            !system.setContinuousMetric(
                "testProgress",
                98,
                980
            ) &&
            system.getMetric("testProgress") === 99;

        system.destroy();

        const destroyedPassed =
            !system.setContinuousMetric(
                "testProgress",
                98,
                1000
            ) &&
            !system.setMetric("testProgress", 98) &&
            system.getMetric("testProgress") === undefined &&
            metricEvents === 11;

        const passed =
            ratePassed &&
            finalPassed &&
            duplicatePassed &&
            invalidTimePassed &&
            destroyedPassed;

        return (
            `${passed ? "PASS" : "FAIL"}: ${rateMessage}; ` +
            `final: ${finalPassed ? "OK" : "FAIL"}; ` +
            `duplicate: ${duplicatePassed ? "OK" : "FAIL"}; ` +
            `time: ${invalidTimePassed ? "OK" : "FAIL"}; ` +
            `destroy: ${destroyedPassed ? "OK" : "FAIL"}`
        );
    } finally {
        system.destroy();

        eventBus.off(
            MOCK_EVENTS.METRIC_CHANGED,
            countMetric
        );

        eventBus.off(
            MOCK_EVENTS.TIMER_UPDATED,
            countTimer
        );

        disconnect();
    }
}

export function MetricEditor({ definition, value, onChange, disabled }) {
    const { metricId, label, type, min, max } = definition;
    const common = { id: `preview-${metricId}`, disabled };
    let input;
    if (type === METRIC_TYPES.STATUS) {
        input = <select {...common} value={value === undefined ? "" : String(value)}
            onChange={event => onChange(event.target.value === "true")}>
            <option value="" disabled>Missing</option>
            <option value="true">Yes</option><option value="false">No</option>
        </select>;
    } else if (type === METRIC_TYPES.TEXT) {
        input = <input {...common} type="text" value={value ?? ""}
            onChange={event => onChange(event.target.value)} />;
    } else if (type === METRIC_TYPES.PROGRESS || type === METRIC_TYPES.COMPASS) {
        input = <input {...common} type="range"
            min={type === METRIC_TYPES.COMPASS ? 0 : min}
            max={type === METRIC_TYPES.COMPASS ? 359 : max} step="1"
            value={value ?? (type === METRIC_TYPES.COMPASS ? 0 : min)}
            onChange={event => onChange(Number(event.target.value))} />;
    } else {
        input = <input {...common} type="number" min="0" step="1" value={value ?? ""}
            onChange={event => {
                if (event.target.value !== "") onChange(Number(event.target.value));
            }} />;
    }
    return <label className="hud-sandbox__field" htmlFor={common.id}>
        <span>{label} · {value === undefined ? "—" : String(value)}</span>
        {input}
    </label>;
}

export function HUDSandbox() {
    const [harness] = useState(createPreviewHarness);
    const state = useHUD(harness.store);
    const [width, setWidth] = useState("100%");
    const [notice, setNotice] = useState("");

    useEffect(() => {
        const disconnect = harness.store.connect();
        harness.load(1);
        return () => { harness.destroy(); disconnect(); };
    }, [harness]);

    const running = state.phase === GAME_STATES.RUNNING;

    return <main className="hud-sandbox">
        <section className="hud-sandbox__tools" aria-label="Development test controls">
            <h1>OFF COURSE — HUD Sandbox</h1>
            <p className="hud-sandbox__note">Development only · V2 visual fixtures · Real HUD components</p>
            <div className="hud-sandbox__row">
                {PREVIEWS.map(preview => <button key={preview.id} type="button"
                    aria-pressed={state.levelId === preview.id}
                    onClick={() => { harness.load(preview.id); setNotice(""); }}>
                    {preview.id} · {preview.name}
                </button>)}
            </div>
            <div className="hud-sandbox__row">
                <label>Available width <select value={width} onChange={event => setWidth(event.target.value)}>
                    {[["100%", "Window width"], ["1920px", "1920 px"], ["1440px", "1440 px"],
                    ["1366px", "1366 px"], ["1024px", "1024 px"], ["800px", "800 px"], ["760px", "760 px"]]
                        .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></label>
                <span>Phase: {state.phase}</span>
                <button type="button" disabled={!state.levelId} onClick={() => { harness.load(state.levelId); setNotice(""); }}>Reset preview</button>
                <button type="button" disabled={!state.levelId} onClick={() => { harness.load(state.levelId, true); setNotice(""); }}>Missing values</button>
                <button type="button" disabled={state.phase !== GAME_STATES.READY} onClick={() => harness.start()}>Start preview</button>
            </div>
            <details>
                <summary>Edit metrics / test events</summary>
                <div className="hud-sandbox__fields">
                    {state.definitions.map(definition => <MetricEditor key={definition.metricId}
                        definition={definition} value={state.metrics[definition.metricId]} disabled={!running}
                        onChange={value => harness.update(definition, value)} />)}
                </div>
                <div className="hud-sandbox__row">
                    <button type="button" disabled={!running} onClick={() => harness.addFault("Test alert")}>Add alert</button>
                    {state.faults.map(fault => <button key={fault.faultId} type="button" disabled={!running}
                        onClick={() => harness.resolveFault(fault.faultId)}>Resolve: {fault.message}</button>)}
                    <button type="button" disabled={!running || !state.definitions.some(item =>
                        item.type === METRIC_TYPES.PROGRESS || item.type === METRIC_TYPES.COUNTER ||
                        item.type === METRIC_TYPES.TEXT)}
                        onClick={() => setNotice(harness.testInvalid() ? "PASS: Publisher and store rejected invalid value" : "FAIL: Invalid metric changed state")}>Send invalid value</button>
                    <button type="button" disabled={!state.levelId} onClick={() => {
                        const passed = harness.testStale();
                        setNotice(passed === null ? "Switch stages once before testing" : passed ? "PASS: Old attempt ignored" : "FAIL: Old attempt changed state");
                    }}>Send old attempt event</button>
                    <button type="button" onClick={() => setNotice(testContinuousPublishing())}>Test continuous publishing</button>
                </div>
                <p className="hud-sandbox__note" role="status">{notice}</p>
            </details>
        </section>
        <div className="hud-sandbox__space" aria-hidden="true" />
        <div className="hud-sandbox__viewport" style={{ width }}>
            <GameMenuLayer
                store={harness.store}
                controller={harness.controller}
                onNavigateHome={() => setNotice("Returned to Status (Sandbox preview).")}
                onRestartReady={() => setNotice("Level restarted. Press Start preview to begin.")}
                openInfo={() => setNotice("Information screen (Sandbox preview).")}
            />
        </div>
    </main>;
}

const apiClient = createApiClient({
    baseUrl: "/api",
    csrfHeaders: () => ({
        "X-CSRF-Protection": "1"
    })
});

const authService = createAuthService(apiClient);

if (import.meta.env.DEV) {
    const root = document.getElementById("hud-sandbox-root");

    if (root) {
        createRoot(root).render(
            <AuthProvider service={authService}>
                <BrowserRouter>
                    <HUDSandbox />
                </BrowserRouter>
            </AuthProvider>
        );
    }
}
