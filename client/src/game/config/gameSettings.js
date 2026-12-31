const STORAGE_KEY = "off-course-game-settings";

export const DEFAULT_GAME_SETTINGS = Object.freeze({
    musicVolume: 70,
    effectsVolume: 85,
    muteMusic: false,
    muteEffects: false,
    muteAll: false
});

function clampVolume(value, fallback) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
        return fallback;
    }

    return Math.min(100, Math.max(0, number));
}

export function normalizeGameSettings(settings = {}) {
    const legacyVolume = settings.masterVolume;

    return {
        musicVolume: clampVolume(
            settings.musicVolume ?? legacyVolume,
            DEFAULT_GAME_SETTINGS.musicVolume
        ),

        effectsVolume: clampVolume(
            settings.effectsVolume ?? legacyVolume,
            DEFAULT_GAME_SETTINGS.effectsVolume
        ),

        muteMusic: Boolean(settings.muteMusic),
        muteEffects: Boolean(settings.muteEffects),

        muteAll: typeof settings.muteAll === "boolean"
            ? settings.muteAll
            : Boolean(settings.muted)
    };
}

function loadSettings() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        if (!stored) {
            return { ...DEFAULT_GAME_SETTINGS };
        }

        return normalizeGameSettings(JSON.parse(stored));
    } catch {
        return { ...DEFAULT_GAME_SETTINGS };
    }
}

let currentSettings = loadSettings();

const listeners = new Set();

export function getGameSettings() {
    return { ...currentSettings };
}

export function setGameSettings(patch) {
    const nextSettings = normalizeGameSettings({
        ...currentSettings,
        ...patch
    });

    currentSettings = nextSettings;

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(currentSettings)
        );
    } catch (error) {
        console.warn("Could not persist game settings:", error);
    }

    listeners.forEach(listener => {
        listener(getGameSettings());
    });

    return getGameSettings();
}

export function subscribeGameSettings(listener) {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}
