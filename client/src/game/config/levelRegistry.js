/**
 * Central mapping between level IDs and Phaser scene keys.
 * Based on the A02 integration contracts.
 */
export const LEVEL_REGISTRY = Object.freeze({
    1: "TownScene",
    2: "ShipRepairScene",
    3: "SeaScene",
    4: "FortressScene",
    5: "CaveScene"
});

/**
 * Check whether a level ID is valid.
 */
export function isValidLevelId(levelId) {
    return Number.isInteger(levelId) &&
        Object.hasOwn(LEVEL_REGISTRY, levelId);
}

/**
 * Return the scene key associated with a valid level ID.
 */
export function getSceneKey(levelId) {
    if (!isValidLevelId(levelId)) {
        return null;
    }

    return LEVEL_REGISTRY[levelId];
}