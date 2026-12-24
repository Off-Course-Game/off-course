import { useEffect, useState } from "react";

import { eventBus } from "../utils/eventBus.js";
import { CAVE_EVENTS } from "../config/caveEvents.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

import "./CaveInventory.css";

const ITEMS = ["compass", "flag", "hammer", "torch"];

const ASSET_PATH = `${import.meta.env.BASE_URL}assets/maps/cave/mountain/`;

export function CaveInventory({ onSelectItem }) {
  const [collected, setCollected] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [selected, setSelected] = useState(null);
  const [placed, setPlaced] = useState([]);

  useEffect(() => {
    function updateInventory(event) {
      if (event.levelId !== 5) return;
      console.log("Inventory update:", event.data);

      setCollected(event.data.items);
      setSelected(event.data.selectedItem ?? null);
      setPlaced(event.data.placedItems ?? []);

      if (event.data.items.length === 0) {
        setOpen(false);
      }
    }

    function activate(event) {
      if (event.levelId === 5) {
        setActive(true);
      }
    }

    function deactivate(event) {
      if (event.levelId === 5) {
        setActive(false);
        setOpen(false);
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

  useEffect(() => {
    if (!active) return;

    function handleKeyDown(event) {
      if (event.code === "KeyR" && !event.repeat) {
        setOpen((previous) => !previous);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="cave-inventory">
      <button
        className="cave-inventory-toggle"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
      >
        Pouch ({collected.length}/4)
      </button>

      {open && (
        <div className="cave-inventory-panel">
          <div className="cave-inventory-grid">
            {ITEMS.map((item) => (
              <button
                key={item}
                className={`cave-inventory-slot ${
                  selected === item ? "is-selected" : ""
                }`}
                disabled={!collected.includes(item) || placed.includes(item)}
                aria-pressed={selected === item}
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
        </div>
      )}
    </div>
  );
}
