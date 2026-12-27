import { useEffect, useState } from "react";

import { eventBus } from "../utils/eventBus.js";
import { CAVE_EVENTS } from "../config/caveEvents.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

import "./CaveInventory.css";

const ITEMS = ["compass", "flag", "hammer", "torch"];

const ASSET_PATH = `${import.meta.env.BASE_URL}assets/maps/cave/mountain/`;

export function CaveInventory({ onSelectItem }) {
  const [collected, setCollected] = useState([]);
  const [active, setActive] = useState(false);
  const [selected, setSelected] = useState(null);
  const [placed, setPlaced] = useState([]);

  useEffect(() => {
    function updateInventory(event) {
      if (event.levelId !== 5) return;
      setCollected(event.data.items);
      setSelected(event.data.selectedItem ?? null);
      setPlaced(event.data.placedItems ?? []);
    }

    function activate(event) {
      if (event.levelId === 5) {
        setActive(true);
      }
    }

    function deactivate(event) {
      if (event.levelId === 5) {
        setActive(false);
      }
    }

    function reset(event) {
      if (event.levelId !== 5) return;

      deactivate(event);
      setCollected([]);
      setSelected(null);
      setPlaced([]);
    }

    const listeners = [
      [CAVE_EVENTS.INVENTORY_CHANGED, updateInventory],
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
  }, []);

  const slots = Array.from(
    { length: ITEMS.length },
    (_, index) => collected[index] ?? null,
  );

  return (
    <div className="cave-inventory">
      <div className="cave-inventory-grid">
        {slots.map((item, index) => (
          <button
            key={index}
            type="button"
            className={`cave-inventory-slot ${
              item && selected === item ? "is-selected" : ""
            }`}
            disabled={!active || !item || placed.includes(item)}
            aria-label={collected.includes(item) ? item : "Unknown clue"}
            aria-pressed={Boolean(item && selected === item)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelectItem(item)}
          >
            {placed.includes(item) ? (
              <span className="cave-inventory-placed">Placed</span>
            ) : collected.includes(item) ? (
              <img
                src={`${ASSET_PATH}${item}.png`}
                alt={item}
                draggable={false}
              />
            ) : (
              <span>?</span>
            )}
          </button>
        ))}
      </div>

      <span className="cave-inventory-count">
        Collected: {collected.length}/{ITEMS.length}
        {" · "}
        Placed: {placed.length}/{ITEMS.length}
      </span>
    </div>
  );
}
