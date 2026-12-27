import { useEffect, useState } from "react";

import { eventBus } from "../utils/eventBus.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

import {
  COMPASS_HEADING_CHANGED,
  normalizeHeading,
} from "../systems/compassSystem.js";

import "./Compass.css";

import { GAME_STATES } from "../config/gameStates.js";

import { createPortal } from "react-dom";

const ASSETS = `${import.meta.env.BASE_URL}assets/ui/`;

export function Compass({
  levelId,
  mode = "handheld",
  initialHeading = 0,
  showToggle = true,
  embedded = false,
  controller = null,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [heading, setHeading] = useState(initialHeading);

  const rotation = mode === "map" ? 0 : -heading;

  useEffect(() => {
    function updateHeading(event) {
      if (event.levelId !== levelId) return;

      const value = normalizeHeading(event.data.heading);

      if (value !== null) {
        setHeading(value);
      }
    }

    function activate(event) {
      if (event.levelId === levelId) {
        setActive(true);
      }
    }

    function deactivate(event) {
      if (event.levelId === levelId) {
        setActive(false);
        setOpen(false);
      }
    }

    function reset(event) {
      if (event.levelId !== levelId) return;

      deactivate(event);
      setHeading(initialHeading);
    }

    const listeners = [
      [COMPASS_HEADING_CHANGED, updateHeading],
      [GAME_EVENTS.LEVEL_STARTED, activate],
      [GAME_EVENTS.GAME_RESUMED, activate],
      [GAME_EVENTS.GAME_PAUSED, deactivate],
      [GAME_EVENTS.LEVEL_COMPLETED, deactivate],
      [GAME_EVENTS.LEVEL_FAILED, deactivate],
      [GAME_EVENTS.LEVEL_DESTROYED, reset],
    ];

    listeners.forEach(([event, handler]) => {
      eventBus.on(event, handler);
    });

    return () => {
      listeners.forEach(([event, handler]) => {
        eventBus.off(event, handler);
      });
    };
  }, [levelId, initialHeading]);
  useEffect(() => {
    function handleKeyDown(event) {
      if (
        event.code !== "KeyC" ||
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
      ) {
        return;
      }

      const state = controller?.getState();

      const isRunning = controller
        ? state?.state === GAME_STATES.RUNNING && state?.levelId === levelId
        : active;

      if (!isRunning) return;

      setOpen((previous) => !previous);
    }

    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [active, controller, levelId]);

  if (!active && !embedded) return null;

  const compassFace = (
    <div className="game-compass-face">
      <img
        src={`${ASSETS}player-status/compass_rose.png`}
        alt="Compass rose"
        draggable={false}
        style={{
          transform: mode === "marine" ? `rotate(${rotation}deg)` : undefined,
        }}
      />

      {mode !== "marine" && (
        <div
          className="game-compass-needle"
          style={{
            transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
          }}
        />
      )}

      {mode === "marine" && <div className="game-compass-marine-marker" />}
    </div>
  );

  return (
    <div
      className={
        embedded ? "game-compass game-compass--embedded" : "game-compass"
      }
    >
      {showToggle ? (
        <button
          className="game-compass-toggle"
          aria-expanded={open}
          disabled={!active}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setOpen((previous) => !previous)}
        >
          <img src={`${ASSETS}hud/hud-icon-compass.png`} alt="" />
          Compass [C]
        </button>
      ) : (
        <div className="game-compass-hint">
          <img src={`${ASSETS}hud/hud-icon-compass.png`} alt="" />
          <span>Press C</span>
        </div>
      )}
      {open &&
        (embedded
          ? createPortal(
              <div className="game-compass-corner">{compassFace}</div>,
              document.fullscreenElement ?? document.body,
            )
          : compassFace)}
    </div>
  );
}
