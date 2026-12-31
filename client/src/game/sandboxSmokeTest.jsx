import { StrictMode, useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { TownScene } from "./scenes/TownScene.js";
import { GameHost } from "./components/GameHost.jsx";
import { PlayerRuntimeDemoScene } from "./scenes/PlayerRuntimeDemoScene.js";
import { SeaScene } from "./scenes/SeaScene.js";
import { FortressScene } from "./scenes/FortressScene.js";
import { createHUDStore, useHUD } from "../hooks/useHUD.js";
import { HUD } from "../components/hud/HUD.jsx";
import { GAME_EVENTS } from "./config/gameEvents.js";
import { GAME_STATES } from "./config/gameStates.js";
import { getHudConfig } from "./config/hudConfig.js";
import { eventBus } from "./utils/eventBus.js";

class SandboxShipRepairScene extends PlayerRuntimeDemoScene {
    constructor() { super("ShipRepairScene"); }
}
const scenes = {
    TownScene,
    ShipRepairScene: SandboxShipRepairScene,
    SeaScene,
    FortressScene,
};

function SandboxHud({ store, actions }) {
    const snapshot = useHUD(store);
    return <>
        <p role="status">Lifecycle: {snapshot.phase}</p>
        {(snapshot.levelId === 1 || snapshot.levelId === 3) && (
    <HUD store={store} actions={actions} />
)}
        {snapshot.phase === GAME_STATES.COMPLETED && <p role="status">Local completion verified. No server save was made.</p>}
        {snapshot.phase === GAME_STATES.FAILED && <p role="status">Attempt failed. Restart to retry.</p>}
    </>;
}

export function SandboxTestApp() {
    const [controller, setController] = useState(null);
    const [status, setStatus] = useState("Initializing...");
    const [integrity, setIntegrity] = useState("85");
    const handleControllerReady = useCallback(instance => {
        setController(instance);
        setStatus(instance ? "Game initialized" : "Game destroyed");
    }, []);
    const store = useMemo(() => controller ? createHUDStore({
        controller, eventBus, gameEvents: GAME_EVENTS,
        getConfig: levelId => getHudConfig(levelId)
    }) : null, [controller]);
    useEffect(() => store?.connect(), [store]);
    const executeCommand = useCallback(async command => {
        if (!controller) return;
        try {
            const result = await command();
            console.log("Game command result:", result);
            setStatus(result.ok ? `Success: ${result.state}` : `Failed: ${result.code}`);
        } catch (error) {
            console.error("Game command failed:", error);
            setStatus("Unexpected error");
        }
    }, [controller]);
    const loadLevel = levelId => executeCommand(async () => {
        const gameBefore = controller.game;
        const result = await controller.loadLevel({ levelId, initialData: levelId === 3 ? { shipState: { shipIntegrity: Number(integrity) } } : {} });
        if (result.ok && levelId === 2 && gameBefore && controller.game) {
            console.log("Transition verification:", { samePhaserInstance: gameBefore === controller.game, townSceneInactive: !controller.game.scene.isActive("TownScene"), townSceneNotPaused: !controller.game.scene.isPaused("TownScene"), shipRepairSceneActive: controller.game.scene.isActive("ShipRepairScene") });
        }
        return result;
    });
    useEffect(() => {
        if (!controller) return;
        const onKeyDown = event => {
            if (event.code !== "KeyP" || event.repeat || event.target?.matches?.("input, textarea, select, button") || event.target?.isContentEditable) return;
            const { state } = controller.getState();
            if (state === GAME_STATES.RUNNING) { event.preventDefault(); void executeCommand(() => controller.pauseLevel()); }
            else if (state === GAME_STATES.PAUSED) { event.preventDefault(); void executeCommand(() => controller.resumeLevel()); }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [controller, executeCommand]);
    const validIntegrity = integrity.trim() !== "" && Number.isFinite(Number(integrity)) && Number(integrity) > 0 && Number(integrity) <= 100;
    const actions = { pause: () => executeCommand(() => controller.pauseLevel()), resume: () => executeCommand(() => controller.resumeLevel()), exit: () => executeCommand(() => controller.destroyLevel()) };
    return <main>
        <h1>OFF COURSE — Levels Integration Check</h1>
        <p>Status: {status}</p>
        <p>Arrows: steer and sail · R: bail water · SPACE: timed cannon (combat zone only) · E: anchor in berth · P: pause/resume</p>
        <GameHost scenes={scenes} onControllerReady={handleControllerReady} className="game-container" />
        {store && <SandboxHud store={store} actions={actions} />}
        <section className="sandbox-controls">
            <label>Initial ship integrity <input type="number" min="0.01" max="100" step="any" value={integrity} onChange={event => setIntegrity(event.target.value)} /></label>
            <button disabled={!controller} onClick={() => loadLevel(1)}>Load Level 1</button>
            <button disabled={!controller} onClick={() => loadLevel(2)}>Load Level 2</button>
            <button disabled={!controller || !validIntegrity} onClick={() => loadLevel(3)}>Load Level 3</button>
            <button disabled={!controller} onClick={() => loadLevel(4)}>Load Level 4</button>
            <button disabled={!controller} onClick={() => executeCommand(() => controller.startLevel())}>Start</button>
            <button disabled={!controller} onClick={actions.pause}>Pause</button>
            <button disabled={!controller} onClick={actions.resume}>Resume</button>
            <button disabled={!controller} onClick={() => executeCommand(() => controller.restartLevel())}>Restart</button>
            <button disabled={!controller} onClick={actions.exit}>Destroy</button>
        </section>
    </main>;
}

if (import.meta.env.DEV) {
    const rootElement = document.getElementById("sandbox-root");
    if (rootElement) createRoot(rootElement).render(<StrictMode><SandboxTestApp /></StrictMode>);
}
