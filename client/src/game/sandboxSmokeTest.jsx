import { StrictMode, useCallback, useState } from "react";
import { createRoot } from "react-dom/client";

import { GameHost } from "./components/GameHost.jsx";

import { PlayerRuntimeDemoScene } from "./scenes/PlayerRuntimeDemoScene.js";
import { SeaScene } from "./scenes/SeaScene.js";

class SandboxShipRepairScene extends PlayerRuntimeDemoScene {
  constructor() {
    super("ShipRepairScene");
  }
}
const scenes = {
  TownScene: PlayerRuntimeDemoScene,
  ShipRepairScene: SandboxShipRepairScene,
  SeaScene: SeaScene,
};

export function SandboxTestApp() {
  const [controller, setController] = useState(null);
  const [status, setStatus] = useState("Initializing...");

  const handleControllerReady = useCallback((instance) => {
    setController(instance);
    setStatus(instance ? "Game initialized" : "Game destroyed");
  }, []);

  const executeCommand = async (command) => {
    if (!controller) {
      setStatus("Game controller is not ready");
      return;
    }

    try {
      const gameBefore = controller.game;

      const result = await command();

      const gameAfter = controller.game;

      let nextStatus = result.ok
        ? `Success: ${result.state}`
        : `Failed: ${result.code}`;

      console.log("Game command result:", result);

      // Verify a transition only when Level 2 reuses
      // an existing Phaser instance (rather than being loaded as the first level).
      if (result.ok && result.levelId === 2 && gameBefore && gameAfter) {
        const transitionChecks = {
          samePhaserInstance: gameBefore === gameAfter,

          townSceneInactive: !gameAfter.scene.isActive("TownScene"),

          townSceneNotPaused: !gameAfter.scene.isPaused("TownScene"),

          shipRepairSceneActive: gameAfter.scene.isActive("ShipRepairScene"),
        };

        const transitionPassed = Object.values(transitionChecks).every(Boolean);

        console.log("Transition verification:", {
          ...transitionChecks,
          passed: transitionPassed,
        });

        nextStatus = transitionPassed
          ? "Success: Level 2 transition verified"
          : "Warning: Level 2 loaded, but transition verification failed";
      }

      setStatus(nextStatus);
    } catch (error) {
      console.error("Game command failed:", error);
      setStatus("Unexpected error");
    }
  };

  return (
    <main>
      <h1>OFF COURSE - A03 Sandbox</h1>

      <p>Status: {status}</p>

      <GameHost
        scenes={scenes}
        onControllerReady={handleControllerReady}
        className="game-container"
      />

      <section>
        <button
          disabled={!controller}
          onClick={() =>
            executeCommand(() =>
              controller.loadLevel({
                levelId: 1,
                initialData: {},
              }),
            )
          }
        >
          Load Level 1
        </button>

        <button
          disabled={!controller}
          onClick={() =>
            executeCommand(() =>
              controller.loadLevel({
                levelId: 2,
                initialData: {},
              }),
            )
          }
        >
          Load Level 2
        </button>        
        <button
          disabled={!controller}
          onClick={() =>
            executeCommand(() =>
              controller.loadLevel({
                levelId: 3,
                initialData: {
                  shipState: {
                    shipIntegrity: 85,
                  },
                },
              }),
            )
          }
        >
          Load Level 3
        </button>

        <button
          disabled={!controller}
          onClick={() => executeCommand(() => controller.startLevel())}
        >
          Start
        </button>

        <button
          disabled={!controller}
          onClick={() => executeCommand(() => controller.pauseLevel())}
        >
          Pause
        </button>

        <button
          disabled={!controller}
          onClick={() => executeCommand(() => controller.resumeLevel())}
        >
          Resume
        </button>

        <button
          disabled={!controller}
          onClick={() => executeCommand(() => controller.restartLevel())}
        >
          Restart
        </button>

        <button
          disabled={!controller}
          onClick={() => executeCommand(() => controller.destroyLevel())}
        >
          Destroy
        </button>
      </section>
    </main>
  );
}

if (import.meta.env.DEV) {
  const rootElement = document.getElementById("sandbox-root");

  if (rootElement) {
    createRoot(rootElement).render(
      <StrictMode>
        <SandboxTestApp />
      </StrictMode>,
    );
  }
}
