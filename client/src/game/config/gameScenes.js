
import { BaseScene } from "../scenes/BaseScene.js";
import { TownScene } from "../scenes/TownScene.js";
import { ShipRepairScene } from "../scenes/ShipRepairScene.js";
import { SeaScene } from "../scenes/SeaScene.js";
import { FortressScene } from "../scenes/FortressScene.js";
import { CaveScene } from "../scenes/CaveScene.js";
import { LEVEL_REGISTRY } from "./levelRegistry.js";

function createPlaceholderScene(sceneKey) {
    return class extends BaseScene {
        constructor() {
            super(sceneKey);
        }

        create() {
            this.markReady();
        }
    };
}

const PLACEHOLDER_SCENES = Object.fromEntries(
    Object.values(LEVEL_REGISTRY).map(sceneKey => [
        sceneKey,
        createPlaceholderScene(sceneKey)
    ])
);

// Register implemented level scenes here.
export const GAME_SCENES = {
    ...PLACEHOLDER_SCENES,
    TownScene,
    ShipRepairScene,
    SeaScene,
    FortressScene,
    CaveScene,
};
