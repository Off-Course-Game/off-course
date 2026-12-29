import { useEffect, useMemo, useState } from "react";

import { GameHost } from "./GameHost.jsx";
import { GAME_SCENES } from "../config/gameScenes.js";
import { GAME_STATES } from "../config/gameStates.js";
import Button from "../../components/ui/Button.jsx";

import GameMenuLayer from "../../components/menus/GameMenuLayer.jsx";
import { useNavigate } from "react-router-dom";
import { createHUDStore } from "../../hooks/useHUD.js";
import { eventBus } from "../utils/eventBus.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

import LevelInstructions from "../../components/mission/LevelInstructions.jsx";
import CinematicOverlay from "../cinematics/CinematicOverlay.jsx";
import { captureGameFrame } from "../utils/captureGameFrame.js";

import { LEVEL_UI_REGISTRY } from "../config/levelUiRegistry.js";

function GameScreen({ levelId, shipIntegrity, onOutcome, introSeenRef }) {
  const [cinematic, setCinematic] = useState(false);
  const [starting, setStarting] = useState(false);
  const navigate = useNavigate();
  const [controller, setController] = useState(null);
  const [result, setResult] = useState(null);
  const LevelUI = LEVEL_UI_REGISTRY[levelId];

  const hudStore = useMemo(() => {
    if (!controller) return null;

    return createHUDStore({
      controller,
      eventBus,
      gameEvents: GAME_EVENTS,
    });
  }, [controller]);
  useEffect(() => {
    if (!controller) return;

    let active = true;
    let handledAttemptId = null;

    function handleOutcome(event, type, expectedState) {
      queueMicrotask(() => {
        if (!active) return;

        const current = controller.getState();

        if (
          event.levelId !== levelId ||
          event.attemptId !== current.attemptId ||
          current.state !== expectedState ||
          handledAttemptId === event.attemptId
        ) {
          return;
        }

        handledAttemptId = event.attemptId;

        const completedOutcome = {
          type,
          levelId,
          attemptId: event.attemptId,
          reason: event.data.reason,
          result: event.data.result,
        };

        // Phaser renders paused scenes. Capture that final frame
        // before React unmounts GameScreen and destroys the canvas.
        void captureGameFrame(controller.game).then((backgroundImage) => {
          if (!active) return;

          const latest = controller.getState();
          if (
            latest.attemptId !== event.attemptId ||
            latest.state !== expectedState
          ) {
            return;
          }

          onOutcome({ ...completedOutcome, backgroundImage });
        });
      });
    }

    function handleFailed(event) {
      handleOutcome(event, "failure", GAME_STATES.FAILED);
    }

    function handleCompleted(event) {
      handleOutcome(event, "success", GAME_STATES.COMPLETED);
    }

    eventBus.on(GAME_EVENTS.LEVEL_FAILED, handleFailed);
    eventBus.on(GAME_EVENTS.LEVEL_COMPLETED, handleCompleted);

    return () => {
      active = false;
      eventBus.off(GAME_EVENTS.LEVEL_FAILED, handleFailed);
      eventBus.off(GAME_EVENTS.LEVEL_COMPLETED, handleCompleted);
    };
  }, [controller, levelId, onOutcome]);

  useEffect(() => {
    if (!controller || !hudStore) return;

    const disconnectHUD = hudStore.connect();

    let active = true;

    const initialData = levelId === 3 ? { shipState: { shipIntegrity } } : {};

    controller
      .loadLevel({ levelId, initialData })
      .then((response) => {
        if (active) setResult(response);
      })
      .catch(() => {
        if (active) {
          setResult({ ok: false, code: "LOAD_FAILED" });
        }
      });

    return () => {
      active = false;
      disconnectHUD();
    };
  }, [controller, hudStore, levelId, shipIntegrity]);

  return (
    <section
      className={`gameplay-screen${cinematic ? " is-cinematic" : ""}`}
    >
      <GameHost
        scenes={GAME_SCENES}
        onControllerReady={setController}
        className="game-stage-host"
      />

      {(!result || !result.ok) && (
        <div className="gameplay-load-state" role={result ? "alert" : "status"}>
          <p>
            {result
              ? "Could not start or load the mission."
              : "Loading level..."}
          </p>

          <Button
            variant="teal"
            onClick={() => navigate("/status", { replace: true })}
          >
            Back to Map
          </Button>
        </div>
      )}
      {controller && (
        <CinematicOverlay
          controller={controller}
          onActiveChange={setCinematic}
        />
      )}
      {result?.ok && result.state === GAME_STATES.READY && !starting && (
        <LevelInstructions
          levelId={levelId}
          isReady={true}
          onStart={async () => {
            setStarting(true);
            const scene = controller.game?.scene.getScene(
              controller.activeSceneKey,
            );

            // Plays once per visit: a retry goes straight back to the game.
            if (scene?.playIntro && !introSeenRef?.current) {
              const { attemptId } = controller.getState();
              if (introSeenRef) introSeenRef.current = true;

              try {
                await scene.playIntro();
              } catch (error) {
                console.error("Level intro failed", error);
              }

              if (controller.getState().attemptId !== attemptId) return;
            }

            setResult(await controller.startLevel());
            setStarting(false);
          }}
          onBack={() => navigate("/status", { replace: true })}
        />
      )}
      {hudStore && controller && (
        <GameMenuLayer
          store={hudStore}
          controller={controller}
          gameController={controller}
          onNavigateHome={() => navigate("/status", { replace: true })}
          onRestartReady={() =>
            setResult({ ok: true, ...controller.getState() })
          }
          levelTools={
            LevelUI ? (
              <LevelUI controller={controller} levelId={levelId} />
            ) : null
          }
        />
      )}
      {/*Development only -----------------------------------*/}
      <div className="gameplay-dev-actions">
        {import.meta.env.DEV &&
          controller &&
          result?.state === GAME_STATES.RUNNING && (
            <Button
              variant="burgundy"
              onClick={() => {
                if (controller.getState().state !== GAME_STATES.RUNNING) return;

                const scene = controller.game.scene.getScene(
                  controller.activeSceneKey,
                );

                scene.emitGameEvent(GAME_EVENTS.LEVEL_FAILED, {
                  reason: "UNKNOWN",
                });
              }}
            >
              FAIL GAME
            </Button>
          )}
        {import.meta.env.DEV &&
          controller &&
          result?.state === GAME_STATES.RUNNING && (
            <Button
              variant="teal"
              onClick={() => {
                if (controller.getState().state !== GAME_STATES.RUNNING) return;

                const results = {
                  1: {
                    metrics: { score: 1000, stones: 10 },
                  },
                  2: {
                    metrics: {
                      shipIntegrity: 85,
                      waterLevel: 0,
                      shipReady: true,
                    },
                    shipState: { shipIntegrity: 85 },
                  },
                  3: {
                    metrics: { shipIntegrity: 80 },
                  },
                  4: {
                    metrics: { mapCollected: true },
                  },
                  5: {
                    metrics: {
                      objectiveCompleted: true,
                    },
                  },
                };

                const scene = controller.game.scene.getScene(
                  controller.activeSceneKey,
                );

                // Town: go through the real win path so the ending plays.
                if (scene.completeTownLevel) {
                  scene.score = results[1].metrics.score;
                  scene.mapCollected = true;
                  scene.completeTownLevel();
                  return;
                }

                scene.emitGameEvent(GAME_EVENTS.LEVEL_COMPLETED, {
                  result: results[levelId],
                });
              }}
            >
              WIN GAME
            </Button>
          )}
      </div>
    </section>
  );
}

export default GameScreen;
