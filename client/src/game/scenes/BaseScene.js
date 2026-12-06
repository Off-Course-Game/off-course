import Phaser from "phaser";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { eventBus } from "../utils/eventBus.js";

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
    }

    /**
     * Initialize a new level attempt.
     */
    init(data) {
        this.levelId = data.levelId;
        this.attemptId = data.attemptId;
        this.initialData = structuredClone(data.initialData);

        this.cleanupCallbacks = [];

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

        eventBus.emit(eventName, {
            levelId: this.levelId,
            attemptId: this.attemptId,
            data: structuredClone(data)
        });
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

        const errors = [];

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

        this.cleanupErrors.push(...errors);
    }
}