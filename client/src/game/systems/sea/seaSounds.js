// Level 3 audio, played through the shared AudioManager so the Settings toggles apply.
const ROOT = `${import.meta.env?.BASE_URL ?? "/"}assets/audio/`;
const EFFECTS = Object.freeze({
    cannon: "sea/sea-cannon", splash: "sea/sea-splash", crack: "sea/sea-crack", thunder: "sea/sea-thunder", horn: "sea/sea-horn",
    collect: "sfx/level2-collect", rope: "sfx/level2-rope", sail: "sfx/level2-sail"
});
const MUSIC = Object.freeze({ calm: "ambience/level2-waves", storm: "sea/sea-storm", battle: "sea/sea-battle" });
const keyOf = path => path.split("/").at(-1);

export function loadSeaSounds(scene) {
    for (const path of [...Object.values(EFFECTS), ...Object.values(MUSIC)]) scene.load.audio(keyOf(path), `${ROOT}${path}.wav`);
}

export function createSeaSounds(scene) {
    let current = null, sound = null;
    const ready = key => Boolean(scene.audioManager && scene.cache?.audio?.exists(key));
    return {
        play(name, volume = .8) {
            const key = EFFECTS[name] && keyOf(EFFECTS[name]);
            if (key && ready(key)) scene.playEffect(key, { volume });
        },
        music(name) {
            if (name === current) return;
            const key = keyOf(MUSIC[name]);
            if (!ready(key)) return;
            current = name;
            sound = scene.playMusic(key, { volume: name === "calm" ? .45 : .6 });
        },
        pause() { sound?.pause?.(); },
        resume() { sound?.resume?.(); },
        stop() { if (sound) scene.stopMusic(); sound = null; current = null; }
    };
}
