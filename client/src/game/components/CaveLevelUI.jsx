import { CaveInventory } from "./CaveInventory.jsx";
import { Compass } from "./Compass.jsx";
import { CAVE_ACTIONS } from "../config/caveEvents.js";

export function CaveLevelUI({ controller }) {
  return (
    <div className="cave-level-tools">
      <CaveInventory
        onSelectItem={(item) =>
          controller?.performLevelAction(CAVE_ACTIONS.SELECT_ITEM, { item })
        }
      />

      <Compass
        controller={controller}
        levelId={5}
        mode="marine"
        initialHeading={180}
        showToggle={false}
        embedded
      />
    </div>
  );
}
