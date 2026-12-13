
const BASE_PATH = "/assets/sprites/player";
const FILE_PREFIX = "pirate-swordswoman-256px";

const ACTIONS = ["idle", "walk", "run"];

export function loadPlayerAssets(scene) {
    for (const action of ACTIONS) {
        scene.load.atlas(
            `player-${action}`,
            `${BASE_PATH}/${FILE_PREFIX}-sheet-${action}.png`,
            `${BASE_PATH}/${FILE_PREFIX}-${action}.json`
        );
    }
}
