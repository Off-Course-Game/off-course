import { useEffect, useState } from "react";

import { CINEMATIC_INPUT, CINEMATIC_STATE } from "./cinematicChannel.js";
import styles from "./CinematicOverlay.module.css";

const MAP_ART = "/assets/ui/cinematics/treasure-map.webp";
const COMPASS_ART = "/assets/ui/player-status/compass_rose.png";

// The rip, as percentages of the map: top edge to bottom edge.
const TEAR = [
  [51, 0], [48.6, 9], [52.4, 17], [49.2, 24], [53, 33], [50.1, 41],
  [47, 50], [50.8, 57], [48.2, 66], [52, 74], [49, 83], [51.6, 91], [49.6, 100],
];

function clip(side) {
  // A hair of overlap keeps the seam invisible while the map is whole.
  const overlap = side === "left" ? 0.15 : -0.15;
  const tear = TEAR.map(([x, y]) => `${x + overlap}% ${y}%`);
  const corners = side === "left"
    ? ["0% 100%", "0% 0%"]
    : ["100% 100%", "100% 0%"];
  return `polygon(${[...tear, ...corners].join(", ")})`;
}

function MapHalf({ side }) {
  return (
    <div className={`${styles.half} ${styles[side]}`} aria-hidden="true">
      <div className={styles.sheet} style={{ clipPath: clip(side) }}>
        <img src={MAP_ART} alt="" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline className={styles.edge} points={TEAR.map(([x, y]) => `${x},${Math.min(97.5, Math.max(2, y))}`).join(" ")} />
        </svg>
      </div>
    </div>
  );
}

function TornMap({ state }) {
  return (
    <div className={`${styles.stage} ${styles[state]}`}>
      <div className={styles.shade} />
      {state === "join" && (
        <img className={styles.compass} src={COMPASS_ART} alt="" />
      )}
      <div className={styles.map}>
        <MapHalf side="left" />
        <MapHalf side="right" />
      </div>
      {state !== "tug" &&
        Array.from({ length: 14 }, (_, index) => (
          <i
            key={`${state}-${index}`}
            className={styles.speck}
            style={{ "--angle": `${index * 26}deg`, "--reach": `${7 + (index % 4) * 3}vw` }}
          />
        ))}
    </div>
  );
}

export default function CinematicOverlay({ controller, onActiveChange }) {
  const [view, setView] = useState(null);
  const game = controller.game;

  useEffect(() => {
    for (const src of [MAP_ART, COMPASS_ART]) new Image().src = src;
  }, []);

  useEffect(() => {
    if (!game) return;

    function handleState(next) {
      setView(next);
      onActiveChange(next.active);
    }

    game.events.on(CINEMATIC_STATE, handleState);
    return () => game.events.off(CINEMATIC_STATE, handleState);
  }, [game, onActiveChange]);

  const running = Boolean(view?.active && !view.done);

  useEffect(() => {
    if (!running) return;

    function handleKey(event) {
      if (event.code !== "Space") return;
      event.preventDefault();
      game.events.emit(CINEMATIC_INPUT, { type: "grab" });
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [game, running]);

  if (!view?.active) return null;

  return (
    <div
      className={`cinematic-overlay ${styles.overlay}`}
      onPointerMove={() => game.events.emit(CINEMATIC_INPUT, { type: "move" })}
      onPointerDown={() => game.events.emit(CINEMATIC_INPUT, { type: "grab" })}
    >
      <div className={`${styles.bar} ${styles.top}`} />
      <div className={`${styles.bar} ${styles.bottom}`} />

      {view.map && <TornMap state={view.map} />}

      {/* Words about the map sit on it; the rest are part of the level. */}
      <p
        key={view.caption}
        role="status"
        className={view.inWorld ? styles.spoken : `${styles.caption} ${styles[view.map]}`}
      >
        {view.caption}
      </p>

      {running && (
        <button
          type="button"
          className={styles.skip}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => game.events.emit(CINEMATIC_INPUT, { type: "skip" })}
        >
          Skip ›
        </button>
      )}
    </div>
  );
}
