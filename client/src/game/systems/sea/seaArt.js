// Level 3 artwork: one place for texture keys and file names. All art is original (see LICENSES.txt).
const folder = "sprites/environment/sea/art/";

export const ART_IMAGES = Object.freeze({
    "sea3-swell": "water-swell", "sea3-glint": "water-glint", "sea3-mine": "mine", "sea3-crate": "crate",
    "sea3-chest": "chest", "sea3-fort": "fort", "sea3-fort-ruined": "fort-ruined", "sea3-cannon": "cannon",
    "sea3-ball": "cannonball", "sea3-glow": "glow", "sea3-reef-1": "reef-1", "sea3-reef-2": "reef-2", "sea3-reef-3": "reef-3",
    "sea3-chute-1": "chute-1", "sea3-chute-2": "chute-2", "sea3-chute-3": "chute-3",
    "sea3-chute-down-1": "chute-down-1", "sea3-chute-down-2": "chute-down-2", "sea3-chute-down-3": "chute-down-3",
    "sea3-key": "key", "sea3-beam": "beam"
});
// Animation sheets: [file, frame width, frame height, frame count]
export const ART_SHEETS = Object.freeze({
    "sea3-foam": ["foam", 256, 160, 8], "sea3-ripple": ["ripple", 128, 80, 8], "sea3-flame": ["flame", 48, 72, 8],
    "sea3-explosion": ["explosion", 192, 192, 12], "sea3-splash": ["splash", 160, 160, 12]
});

export function loadSeaArt(scene, base) {
    for (const [key, file] of Object.entries(ART_IMAGES)) scene.load.image(key, `${base}${folder}${file}.png`);
    for (const [key, [file, frameWidth, frameHeight]] of Object.entries(ART_SHEETS)) {
        scene.load.spritesheet?.(key, `${base}${folder}${file}.png`, { frameWidth, frameHeight });
    }
}

// Looping frame chosen from gameplay time, so animations freeze on pause.
export const loopFrame = (time, fps, count, offset = 0) => Math.floor(Math.abs(time * fps + offset)) % count;
