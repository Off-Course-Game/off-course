
import Phaser from "phaser";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { eventBus } from "../utils/eventBus.js";
import { GAME_STATES } from "../config/gameStates.js";

/**
 * Shared base class for reusable gameplay scenes.
 */
export class BaseScene extends Phaser.Scene {
    constructor(sceneKey) {
        super({ key: sceneKey });

        this.levelId = null;
        this.attemptId = null;
        this.initialData = null;
        this.cleanupCallbacks = [];
        this.cleanupErrors = [];
        this.isReadyEmitted = false;
        this.isLevelStarted = false;
        this.isOutcomeEmitted = false;
        this.audioManager = null;
    }

    /**
     * Initialize a new level attempt.
     */
    init(data) {
        this.levelId = data.levelId;
        this.attemptId = data.attemptId;
        this.initialData = structuredClone(data.initialData);

        this.cleanupCallbacks = [];
        this.cleanupErrors = [];
        this.isReadyEmitted = false;
        this.isLevelStarted = false;
        this.isOutcomeEmitted = false;

        this.events.once(
            Phaser.Scenes.Events.SHUTDOWN,
            this.cleanupAttempt,
            this
        );

        this.events.once(
            Phaser.Scenes.Events.DESTROY,
            this.cleanupAttempt,
            this
        );
    }

    setAudioManager(audioManager) {
        this.audioManager = audioManager;
    }

    playMusic(key, config = {}) {
        if (!this.audioManager) {
            throw new Error("AudioManager is not available");
        }

        return this.audioManager.playMusic(key, config);
    }

    stopMusic() {
        this.audioManager?.stopMusic();
    }

    playEffect(key, config = {}) {
        if (!this.audioManager) {
            throw new Error("AudioManager is not available");
        }

        return this.audioManager.playEffect(key, config);
    }

    /**
     * Emit a shared game event using the agreed envelope.
     */
    emitGameEvent(eventName, data = {}) {
        if (!Object.hasOwn(GAME_EVENTS, eventName)) {
            throw new Error(`Unknown game event: ${eventName}`);
        }

        if (this.levelId === null || this.attemptId === null) {
            return;
        }

        if (
            data === null ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {
            throw new TypeError("Event data must be an object");
        }

        const isOutcomeEvent =
            eventName === GAME_EVENTS.LEVEL_COMPLETED ||
            eventName === GAME_EVENTS.LEVEL_FAILED;

        // Allow only one terminal outcome per started attempt.
        if (
            isOutcomeEvent &&
            (!this.isLevelStarted || this.isOutcomeEmitted)
        ) {
            return;
        }

        const eventData = structuredClone(data);

        if (isOutcomeEvent) {
            this.isOutcomeEmitted = true;
        }

        eventBus.emit(eventName, {
            levelId: this.levelId,
            attemptId: this.attemptId,
            data: eventData
        });
    }
    /**
     * Notify the Game Controller that the scene is ready.
     */
    markReady() {
        if (this.isReadyEmitted) {
            return false;
        }

        if (this.levelId === null || this.attemptId === null) {
            throw new Error(
                "Cannot mark scene ready without an active attempt"
            );
        }

        this.isReadyEmitted = true;

        this.emitGameEvent(GAME_EVENTS.LEVEL_READY, {
            status: GAME_STATES.READY
        });

        return true;
    }

    /**
     * Start gameplay after explicit approval.
     */
    startLevel() {
        if (!this.isReadyEmitted || this.isLevelStarted) {
            return false;
        }

        if (this.levelId === null || this.attemptId === null) {
            return false;
        }

        this.isLevelStarted = true;

        try {
            this.onLevelStart();

            this.emitGameEvent(
                GAME_EVENTS.LEVEL_STARTED,
                {
                    status: GAME_STATES.RUNNING
                }
            );

            return true;
        } catch (error) {
            this.isLevelStarted = false;
            throw error;
        }
    }

    /**
     * Extension hook for level-specific start logic.
     */
    onLevelStart() {
        // Override in gameplay scenes when needed.
    }

    /**
     * Register a resource cleanup callback for this attempt.
     */
    registerCleanup(callback) {
        if (typeof callback !== "function") {
            throw new TypeError("Cleanup callback must be a function");
        }

        this.cleanupCallbacks.push(callback);
    }

    /**
     * Release resources owned by the current attempt.
     */
    cleanupAttempt() {
        this.events.off(
            Phaser.Scenes.Events.SHUTDOWN,
            this.cleanupAttempt,
            this
        );

        this.events.off(
            Phaser.Scenes.Events.DESTROY,
            this.cleanupAttempt,
            this
        );

        const errors = [...this.cleanupErrors];

        while (this.cleanupCallbacks.length > 0) {
            const callback = this.cleanupCallbacks.pop();

            try {
                callback();
            } catch (error) {
                errors.push(error);
            }
        }

        this.levelId = null;
        this.attemptId = null;
        this.initialData = null;
        this.isLevelStarted = false;

        this.cleanupErrors = errors;

        return errors;
    }
}
