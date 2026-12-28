/**
 * Level 2 sound files, played through the shared AudioManager so the Settings
 * toggles apply: actions follow "effects", the sea loop follows "music".
 */
const ROOT = `${import.meta.env.BASE_URL}assets/audio/`;
const EFFECTS = ["jump", "collect", "hurt", "success", "plank", "rope", "pull", "sail", "tear", "wind", "anchor"];
const SEA = "level2-waves";

export function loadLevelSounds(scene) {
    for (const name of EFFECTS) {
        scene.load.audio(`level2-${name}`, `${ROOT}sfx/level2-${name}.wav`);
    }
    scene.load.audio(SEA, `${ROOT}ambience/level2-waves.wav`);
}

export function playSound(scene, name) {
    const key = `level2-${name}`;
    if (scene.cache.audio.exists(key)) scene.playEffect(key);
}

/** The sea is heard outdoors (quay and deck), not inside the hold. */
export function playSea(scene) {
    if (!scene.cache.audio.exists(SEA)) return;
    scene.seaSound = scene.playMusic(SEA, { volume: 0.45 });
}

export function stopSea(scene) {
    if (scene.seaSound) scene.stopMusic();
    scene.seaSound = null;
}
