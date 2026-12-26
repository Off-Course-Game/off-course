import { loadPlayerAssets } from "../../utils/playerAssets.js";

const PREFIX = "pirate-swordswoman-256px";
const PLAYER_BASE = "/assets/sprites/player";
const PLAYER_ACTIONS = ["idle", "walk", "run"];

// Set to false and refresh the page to restore the original artwork.
const USE_HOLD_ART = true;
const HOLD_ART = [
    "anchor",
    "rope-coil",
    "rope-hanging"
];
const extraImages = Object.fromEntries(HOLD_ART.map(name => [
    name, [`ship-hold-art-${name}`, `/assets/sprites/props/ship-repair/hold/${name}.png`]
]));

const OBJECT_IMAGES = Object.freeze({
    ...(USE_HOLD_ART ? extraImages : {}),
    "rope-ladder": ["ship-hold-art-rope-ladder-v2", "/assets/sprites/props/ship-repair/hold/rope-ladder-v2.png"],
    "lantern-brass": ["ship-hold-lantern-brass", "/assets/sprites/props/ship-repair/hold/lantern-brass.png"],
    "scupper": ["ship-hold-scupper", "/assets/sprites/props/ship-repair/hold/scupper.png"],
    "brass-plate": ["ship-hold-brass-plate", "/assets/sprites/props/ship-repair/hold/brass-plate.png"],
    "whirlpool": ["ship-hold-whirlpool", "/assets/sprites/props/ship-repair/hold/whirlpool.png"],
    "art-barrel": ["ship-hold-art-barrel", "/assets/sprites/props/ship-repair/hold/art/barrel.png"],
    "art-barrels": ["ship-hold-art-barrels", "/assets/sprites/props/ship-repair/hold/art/barrels.png"],
    "art-crate": ["ship-hold-art-crate", "/assets/sprites/props/ship-repair/hold/art/crate.png"],
    "art-crates": ["ship-hold-art-crates", "/assets/sprites/props/ship-repair/hold/art/crates.png"],
    "art-lantern3d": ["ship-hold-art-lantern3d", "/assets/sprites/props/ship-repair/hold/art/lantern3d.png"],
    "art-shelf": ["ship-hold-art-shelf", "/assets/sprites/props/ship-repair/hold/art/shelf.png"],
    "art-planks": ["ship-hold-art-planks", "/assets/sprites/props/ship-repair/hold/art/planks.png"],
    "art-sacks": ["ship-hold-art-sacks", "/assets/sprites/props/ship-repair/hold/art/sacks.png"],
    "ladder-lock": ["ship-hold-ladder-lock", "/assets/sprites/props/ship-repair/hold/ladder-lock.png"],
    "nail-straight": ["ship-hold-nail-straight", "/assets/sprites/props/ship-repair/hold/nail-straight.png"],
    "nail-bent": ["ship-hold-nail-bent", "/assets/sprites/props/ship-repair/hold/nail-bent.png"],
    "nail-standing": ["ship-hold-nail-standing", "/assets/sprites/props/ship-repair/hold/nail-standing.png"],
    floor: ["ship-hold-floor", "/assets/tilesets/ship-repair/Floor_Wood_02-128x64.png"],
    props: ["ship-hold-props", "/assets/sprites/props/ship-repair/medieval_props_128x64_no_shadow.png"],
    hammer: ["ship-hold-hammer", "/assets/sprites/props/ship-repair/hammer.png"]
});

export function queueShipHoldAssets(scene) {
    // Reuse shared atlases and keys; we also need the unmodified JSON metadata
    // for the v8 Canvas renderer (pivots, frame rectangles and source FPS).
    if (PLAYER_ACTIONS.some(action => !scene.textures.exists(`player-${action}`))) {
        loadPlayerAssets(scene);
    }
    for (const [key, url] of Object.values(OBJECT_IMAGES)) {
        if (!scene.textures.exists(key)) scene.load.image(key, url);
    }
    for (const action of PLAYER_ACTIONS) {
        const key = `ship-hold-atlas-${action}`;
        if (!scene.cache.json.exists(key)) {
            scene.load.json(key, `${PLAYER_BASE}/${PREFIX}-${action}.json`);
        }
    }
}

export function readShipHoldAssets(scene) {
    const images = {};
    const atlas = {};
    function source(key) {
        if (!scene.textures.exists(key)) throw new Error(`Missing texture: ${key}`);
        const image = scene.textures.get(key).getSourceImage();
        if (!image?.width || !image?.height) throw new Error(`Invalid texture: ${key}`);
        return image;
    }
    for (const [name, [key]] of Object.entries(OBJECT_IMAGES)) {
        images[name] = source(key);
    }
    for (const action of PLAYER_ACTIONS) {
        images[action] = source(`player-${action}`);
        const data = scene.cache.json.get(`ship-hold-atlas-${action}`);
        if (!data?.frames || !data?.meta?.grab3d?.clips?.[0]?.fps) {
            throw new Error(`Invalid player metadata: ${action}`);
        }
        atlas[action] = data;
    }
    return { images, atlas };
}
