import { CaveInventory } from "./CaveInventory.jsx";
import { Compass } from "./Compass.jsx";
import { CAVE_ACTIONS } from "../config/caveEvents.js";

export function CaveLevelUI({ controller }) {
  return (
    <>
      <CaveInventory
        onSelectItem={(item) =>
          controller?.performLevelAction(CAVE_ACTIONS.SELECT_ITEM, { item })
        }
      />

      <Compass levelId={5} mode="marine" initialHeading={180} />
    </>
  );
}
