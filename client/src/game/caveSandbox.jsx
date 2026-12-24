import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { GameHost } from "./components/GameHost.jsx";
import { CaveScene } from "./scenes/CaveScene.js";

import { CaveInventory } from "./components/CaveInventory.jsx";

import { CAVE_ACTIONS } from "./config/caveEvents.js";

import { eventBus } from "./utils/eventBus.js";
import { GAME_EVENTS } from "./config/gameEvents.js";

import { Compass } from "./components/Compass.jsx";

const scenes = { CaveScene };

export function CaveSandbox() {
  const [controller, setController] = useState(null);
  const [status, setStatus] = useState("Initializing...");
  const [busy, setBusy] = useState(false);
  const [victory, setVictory] = useState(false);

  useEffect(() => {
    function handleVictory(event) {
      if (event.levelId !== 5) return;

      setVictory(true);
      setStatus("COMPLETED");

      console.log("Level 5 completed:", event.data.result);
    }

    function resetVictory(event) {
      if (event.levelId === 5) {
        setVictory(false);
      }
    }

    eventBus.on(GAME_EVENTS.LEVEL_COMPLETED, handleVictory);
    eventBus.on(GAME_EVENTS.LEVEL_READY, resetVictory);
    eventBus.on(GAME_EVENTS.LEVEL_DESTROYED, resetVictory);

    return () => {
      eventBus.off(GAME_EVENTS.LEVEL_COMPLETED, handleVictory);
      eventBus.off(GAME_EVENTS.LEVEL_READY, resetVictory);
      eventBus.off(GAME_EVENTS.LEVEL_DESTROYED, resetVictory);
    };
  }, []);
  const handleControllerReady = useCallback((instance) => {
    setController(instance);
    setStatus(instance ? "Ready to load" : "Game destroyed");
  }, []);

  async function execute(command) {
    if (!controller || busy) return;

    setBusy(true);

    try {
      const result = await command();

      setStatus(result.ok ? result.state : `Failed: ${result.code}`);

      console.log(result);
    } catch (error) {
      console.error(error);
      setStatus("Unexpected error");
    } finally {
      setBusy(false);
    }
  }

  async function loadAndStart() {
    const result = await controller.loadLevel({
      levelId: 5,
      initialData: {},
    });

    return result.ok ? controller.startLevel() : result;
  }

  async function restart() {
    const result = await controller.restartLevel();

    return result.ok ? controller.startLevel() : result;
  }

  return (
    <main>
      <h1>Off Course - Level 5 Sandbox</h1>

      <p>Status: {status}</p>

      <button
        disabled={!controller || busy}
        onClick={() => execute(loadAndStart)}
      >
        Load & Start
      </button>

      <button disabled={!controller || busy} onClick={() => execute(restart)}>
        Restart
      </button>

      <button
        disabled={!controller || busy}
        onClick={() => execute(() => controller.pauseLevel())}
      >
        Pause
      </button>

      <button
        disabled={!controller || busy}
        onClick={() => execute(() => controller.resumeLevel())}
      >
        Resume
      </button>

      <div className="cave-game-frame">
        <GameHost
          scenes={scenes}
          onControllerReady={handleControllerReady}
          className="sandbox-game"
        />

        <CaveInventory
          onSelectItem={async (item) => {
            const result = await controller?.performLevelAction(
              CAVE_ACTIONS.SELECT_ITEM,
              { item },
            );

            console.log("Selection result:", item, result);
          }}
        />

        <Compass levelId={5} mode="marine" initialHeading={180} />
        {victory && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 20,
              background: "rgba(15, 25, 20, 0.95)",
              color: "#ffdc88",
              display: "grid",
              placeContent: "center",
              textAlign: "center",
            }}
          >
            <h1>Victory!</h1>
            <p>The gate has been unlocked.</p>
            <p>Level 5 completed.</p>
          </div>
        )}
      </div>

      <p>Arrow keys: Move | Shift: Run</p>
    </main>
  );
}

if (import.meta.env.DEV) {
  createRoot(document.getElementById("cave-sandbox-root")).render(
    <CaveSandbox />,
  );
}
