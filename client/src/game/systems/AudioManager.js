import { normalizeGameSettings } from "../config/gameSettings.js";

export class AudioManager {
    constructor(soundManager, initialSettings) {
        if (!soundManager) {
            throw new Error("Phaser Sound Manager is required");
        }

        this.soundManager = soundManager;

        this.settings = normalizeGameSettings(initialSettings);

        this.musicSounds = new Map();
        this.effectSounds = new Map();

        this.currentMusic = null;

        this.applySettings(this.settings);
    }

    getCategoryVolume(category) {
        if (this.settings.muteAll) {
            return 0;
        }

        if (category === "music" && this.settings.muteMusic) {
            return 0;
        }

        if (category === "effect" && this.settings.muteEffects) {
            return 0;
        }

        return category === "music"
            ? this.settings.musicVolume / 100
            : this.settings.effectsVolume / 100;
    }

    applySettings(settings) {
        this.settings = normalizeGameSettings(settings);

        this.updateSoundVolumes(this.musicSounds, "music");
        this.updateSoundVolumes(this.effectSounds, "effect");

        return { ...this.settings };
    }

    updateSoundVolumes(sounds, category) {
        const categoryVolume = this.getCategoryVolume(category);

        sounds.forEach((baseVolume, sound) => {
            if (sound) {
                sound.volume = baseVolume * categoryVolume;
            }
        });
    }

    playMusic(key, config = {}) {
        if (!key) {
            throw new Error("Music asset key is required");
        }

        this.stopMusic();

        const baseVolume = Math.min(
            1,
            Math.max(0, config.volume ?? 1)
        );

        const sound = this.soundManager.add(key, {
            ...config,
            loop: config.loop ?? true,
            volume: baseVolume * this.getCategoryVolume("music")
        });

        this.musicSounds.set(sound, baseVolume);
        this.currentMusic = sound;

        sound.play();

        return sound;
    }

    stopMusic() {
        if (!this.currentMusic) {
            return;
        }

        const sound = this.currentMusic;

        this.musicSounds.delete(sound);
        this.currentMusic = null;

        sound.stop();
        sound.destroy();
    }

    playEffect(key, config = {}) {
        if (!key) {
            throw new Error("Sound effect asset key is required");
        }

        const baseVolume = Math.min(
            1,
            Math.max(0, config.volume ?? 1)
        );

        const sound = this.soundManager.add(key, {
            ...config,
            loop: false,
            volume: baseVolume * this.getCategoryVolume("effect")
        });

        this.effectSounds.set(sound, baseVolume);

        sound.once("complete", () => {
            this.effectSounds.delete(sound);
            sound.destroy();
        });

        sound.play();

        return sound;
    }

    destroy() {
        this.stopMusic();

        this.effectSounds.forEach((_, sound) => {
            sound.stop();
            sound.destroy();
        });

        this.effectSounds.clear();
        this.musicSounds.clear();
    }
}
