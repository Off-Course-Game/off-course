import { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { GameHost } from "./components/GameHost.jsx";
import { ShipRepairScene } from "./scenes/ShipRepairScene.js";
import { GAME_EVENTS } from "./config/gameEvents.js";
import { GAME_STATES as S } from "./config/gameStates.js";
import { eventBus } from "./utils/eventBus.js";
import { createHUDStore, useHUD } from "../hooks/useHUD.js";
import { HUD } from "../components/hud/HUD.jsx";
import "../index.css";

const scenes = { ShipRepairScene };
const wrap = { maxWidth: "1180px", margin: "auto", padding: "12px" };
const controls = { display: "flex", gap: "8px", flexWrap: "wrap", margin: "10px 0" };
const gameStyle = { width: "100%", aspectRatio: "16/9", background: "#171411", position: "relative" };

function ConnectedControls({ controller }) {
    const store = useMemo(() => createHUDStore({
        controller, eventBus, gameEvents: GAME_EVENTS
    }), [controller]);
    const { phase } = useHUD(store);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("Load level 2 to begin.");

    useEffect(() => store.connect(), [store]);

    async function run(command) {
        setBusy(true);
        try {
            const result = await command();
            setMessage(result.ok ? result.state : `Error: ${result.code}`);
        } catch (error) {
            setMessage(error.message);
        } finally {
            setBusy(false);
        }
    }

    const actions = {
        pause: () => run(() => controller.pauseLevel()),
        resume: () => run(() => controller.resumeLevel()),
        exit: () => {
            if (window.confirm("Destroy this test attempt?")) run(() => controller.destroyLevel());
        },
        info: () => window.alert("Arrows: move. Shift: run. Space: attach plank, strike three nails, climb. E: reserved for pickup.")
    };

    return (
        <>
            <div style={controls}>
                <button type="button" disabled={busy || phase !== S.DESTROYED}
                    onClick={() => run(() => controller.loadLevel({ levelId: 2, initialData: {} }))}>Load level 2</button>
                <button type="button" disabled={busy || phase !== S.READY}
                    onClick={() => run(() => controller.startLevel())}>Start</button>
                <button type="button" disabled={busy || ![S.RUNNING, S.PAUSED, S.FAILED].includes(phase)}
                    onClick={() => run(() => controller.restartLevel())}>Restart</button>
                <button type="button" disabled={busy}
                    onClick={() => run(() => controller.destroyLevel())}>Destroy</button>
                <span role="status">{message}</span>
            </div>
            <HUD store={store} actions={actions} controlsDisabled={busy} showInteractionPrompt={false} />
        </>
    );
}

function Preview() {
    const [controller, setController] = useState(null);
    const onControllerReady = useCallback(instance => setController(instance), []);
    return (
        <main style={wrap}>
            <h1>Off Course — Ship Hold Integration Test</h1>
            <p>Arrows: move · Shift: run · Space: repair and climb. Development only; no progress is saved.</p>
            <div style={gameStyle}>
                <GameHost scenes={scenes} onControllerReady={onControllerReady}
                    className="ship-repair-preview-host" />
            </div>
            {controller ? <ConnectedControls controller={controller} /> : <p>Initializing game…</p>}
            <details style={{ marginTop: "12px" }}>
                <summary>Asset credits</summary>
                <p>Floor — Screaming Brain Studios (CC0); props — rubberduck, Daniel Andersson, yd, Lucian Pavel (CC0); hammer — zisongbr / fmoreira (CC0). Pirate Swordswoman — <a href="https://vinish.dev/free-3d-models/pirates">vinish.dev</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, rendered from 3D to 2D by the project, scaled and animated in this game. See docs/assets/ship-repair-assets.md for full details.</p>
            </details>
            <style>{".ship-repair-preview-host{width:100%;height:100%;position:relative}.ship-repair-preview-host canvas{display:block;outline:none}"}</style>
        </main>
    );
}

if (import.meta.env.DEV) {
    createRoot(document.getElementById("ship-repair-preview")).render(<Preview />);
}
