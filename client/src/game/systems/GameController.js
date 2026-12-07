
import Phaser from "phaser";

import { createGameConfig } from "../config/gameConfig.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { GAME_STATES } from "../config/gameStates.js";
import { eventBus } from "../utils/eventBus.js";
import {
    getSceneKey,
    isValidLevelId
} from "../config/levelRegistry.js";


/**
 * Shared controller for the Phaser game lifecycle.
 * React communicates with Phaser through this controller.
 */
export class GameController {
    constructor({ parent, scenes }) {
        if (!parent) {
            throw new Error("A game parent element is required");
        }

        if (!scenes || typeof scenes !== "object") {
            throw new Error("A scene registry is required");
        }

        this.parent = parent;
        this.scenes = scenes;

        this.game = null;
        this.gameReadyPromise = null;
        this.scenesRegistered = false;
        this.activeSceneKey = null;

        this.levelReadyPromise = null;
        this.resolveLevelReady = null;
        this.rejectLevelReady = null;

        this.originalInitialData = null;
        this.state = GAME_STATES.DESTROYED;

        this.levelId = null;
        this.attemptId = null;
        this.initialData = null;

        this.commandQueue = Promise.resolve();
        this.loadCancellationRequested = false;
        this.listenersRegistered = false;

        this.handleLevelReady =
            this.handleLevelReady.bind(this);

        this.handleLevelLoadFailed =
            this.handleLevelLoadFailed.bind(this);
    }

    /**
     * Return a read-only snapshot of the current state.
     */
    getState() {
        return Object.freeze({
            state: this.state,
            levelId: this.levelId,
            attemptId: this.attemptId
        });
    }

    /**
     * Register shared Event Bus listeners.
     */
    registerListeners() {
        if (this.listenersRegistered) {
            return;
        }

        eventBus.on(
            GAME_EVENTS.LEVEL_READY,
            this.handleLevelReady
        );

        eventBus.on(
            GAME_EVENTS.LEVEL_LOAD_FAILED,
            this.handleLevelLoadFailed
        );

        this.listenersRegistered = true;
    }

    /**
     * Remove only this controller's listeners.
     */
    unregisterListeners() {
        if (!this.listenersRegistered) {
            return;
        }

        eventBus.off(
            GAME_EVENTS.LEVEL_READY,
            this.handleLevelReady
        );

        eventBus.off(
            GAME_EVENTS.LEVEL_LOAD_FAILED,
            this.handleLevelLoadFailed
        );

        this.listenersRegistered = false;
    }

    /**
     * Validate events against the active attempt.
     */
    isCurrentAttempt(event) {
        return Boolean(
            event &&
            event.levelId === this.levelId &&
            event.attemptId === this.attemptId
        );
    }

    handleLevelReady(event) {
        if (!this.isCurrentAttempt(event)) {
            return;
        }

        if (
            this.state !== GAME_STATES.LOADING ||
            event.data?.status !== GAME_STATES.READY
        ) {
            return;
        }

        this.state = GAME_STATES.READY;

        this.resolveLevelReady?.(this.successResult());
    }

    handleLevelLoadFailed(event) {
        if (!this.isCurrentAttempt(event)) {
            return;
        }

        if (this.state !== GAME_STATES.LOADING) {
            return;
        }

        const error = new Error(
            event.data?.message || "Level failed to load"
        );

        error.code = event.data?.code;

        this.rejectLevelReady?.(error);
    }

    /**
     * Serialize state-changing commands.
     */
    enqueueCommand(command) {
        const operation = this.commandQueue.then(command);

        this.commandQueue = operation.catch(() => { });

        return operation;
    }

    /**
     * Generate a unique attempt identifier.
     */
    createAttemptId() {
        return crypto.randomUUID();
    }

    /**
     * Create the Phaser instance once and wait
     * until its initialization is complete.
     */
    async ensureGame() {
        if (!this.gameReadyPromise) {
            const game = new Phaser.Game(
                createGameConfig(this.parent, [])
            );

            this.game = game;

            this.gameReadyPromise = new Promise((resolve, reject) => {
                game.events.once(
                    Phaser.Core.Events.READY,
                    resolve
                );

                game.events.once(
                    Phaser.Core.Events.DESTROY,
                    () => {
                        this.game = null;
                        this.gameReadyPromise = null;
                        this.scenesRegistered = false;

                        reject(
                            new Error("Phaser initialization failed")
                        );
                    }
                );
            });
        }

        await this.gameReadyPromise;

        if (!this.scenesRegistered) {
            Object.entries(this.scenes).forEach(
                ([sceneKey, SceneClass]) => {
                    if (typeof SceneClass !== "function") {
                        throw new TypeError(
                            `Invalid scene class: ${sceneKey}`
                        );
                    }

                    this.game.scene.add(
                        sceneKey,
                        SceneClass,
                        false
                    );
                }
            );

            this.scenesRegistered = true;
        }
    }

    /**
 * Load a level and wait until its scene is ready.
 */
    loadLevel(levelStartData) {
        return this.enqueueCommand(
            () => this.loadLevelInternal(levelStartData)
        );
    }

    /**
     * Internal level loading implementation.
     * Must be called from the command queue.
     */
    async loadLevelInternal(levelStartData) {
        // Validate level start data
        if (
            !levelStartData ||
            typeof levelStartData !== "object" ||
            Array.isArray(levelStartData)
        ) {
            return this.failureResult("INVALID_DATA");
        }

        const { levelId, initialData } = levelStartData;

        if (!isValidLevelId(levelId)) {
            return this.failureResult("INVALID_LEVEL_ID");
        }

        if (
            !initialData ||
            typeof initialData !== "object" ||
            Array.isArray(initialData)
        ) {
            return this.failureResult("INVALID_INITIAL_DATA");
        }

        // Stage 3 requires saved ship state
        // Validate initial data according to A02
        if (levelId === 3) {
            const shipState = initialData.shipState;

            if (
                Object.keys(initialData).length !== 1 ||
                !shipState ||
                typeof shipState !== "object" ||
                Array.isArray(shipState) ||
                Object.keys(shipState).length !== 1 ||
                !Number.isFinite(shipState.shipIntegrity) ||
                shipState.shipIntegrity < 0 ||
                shipState.shipIntegrity > 100
            ) {
                return this.failureResult("INVALID_SHIP_STATE");
            }
        } else if (Object.keys(initialData).length !== 0) {
            return this.failureResult("INVALID_INITIAL_DATA");
        }

        // A new level can only load when no attempt is active
        if (this.state !== GAME_STATES.DESTROYED) {
            return this.failureResult("INVALID_STATE");
        }

        const sceneKey = getSceneKey(levelId);

        if (
            !sceneKey ||
            typeof this.scenes[sceneKey] !== "function"
        ) {
            return this.failureResult("SCENE_NOT_REGISTERED");
        }

        // Prepare the new attempt
        this.levelId = levelId;
        this.attemptId = this.createAttemptId();
        this.loadCancellationRequested = false;

        this.initialData = structuredClone(initialData);

        this.originalInitialData =
            structuredClone(initialData);

        this.activeSceneKey = sceneKey;
        this.state = GAME_STATES.LOADING;

        // Register listeners before the scene can emit events
        this.registerListeners();

        const readyPromise = this.createLevelReadyPromise();
        // Prevent an unhandled rejection if cancellation
        // happens while ensureGame() is still pending.
        readyPromise.catch(() => { });

        try {
            // Ensure that the single Phaser instance exists
            await this.ensureGame();

            if (this.loadCancellationRequested) {
                const error = new Error("Level loading was cancelled");
                error.code = "LOAD_CANCELLED";
                throw error;
            }
            // Start the selected scene
            this.game.scene.start(sceneKey, {
                levelId: this.levelId,
                attemptId: this.attemptId,
                initialData: structuredClone(this.initialData)
            });

            // Wait for LEVEL_READY
            await readyPromise;

            return this.successResult();

        } catch (error) {

            const scene = this.game?.scene.getScene(sceneKey);

            // Stop the failed scene and wait for cleanup
            if (
                scene &&
                this.game.scene.isActive(sceneKey)
            ) {
                const shutdownPromise = new Promise(resolve => {
                    scene.events.once(
                        Phaser.Scenes.Events.SHUTDOWN,
                        resolve
                    );
                });

                this.game.scene.stop(sceneKey);

                await shutdownPromise;
            }

            // Do not report DESTROYED if cleanup failed
            if (scene?.cleanupErrors?.length > 0) {
                this.state = GAME_STATES.FAILED;

                return this.failureResult("CLEANUP_FAILED");
            }

            // Notify React only after cleanup completed
            if (this.game) {
                eventBus.emit(
                    GAME_EVENTS.LEVEL_DESTROYED,
                    {
                        levelId: this.levelId,
                        attemptId: this.attemptId,
                        data: {}
                    }
                );
            }

            this.state = GAME_STATES.DESTROYED;

            this.unregisterListeners();

            this.levelId = null;
            this.attemptId = null;
            this.initialData = null;
            this.originalInitialData = null;
            this.activeSceneKey = null;

            return this.failureResult(
                error.code || "LEVEL_LOAD_FAILED"
            );

        } finally {
            this.levelReadyPromise = null;
            this.resolveLevelReady = null;
            this.rejectLevelReady = null;
        }
    }


    /**
     * Start the currently loaded level.
     */
    startLevel() {
        return this.enqueueCommand(async () => {
            if (this.state !== GAME_STATES.READY) {
                return this.failureResult("INVALID_STATE");
            }

            if (!this.game || !this.activeSceneKey) {
                return this.failureResult("GAME_NOT_AVAILABLE");
            }

            const scene = this.game.scene.getScene(
                this.activeSceneKey
            );

            if (
                !scene ||
                !this.game.scene.isActive(this.activeSceneKey) ||
                typeof scene.startLevel !== "function"
            ) {
                return this.failureResult("SCENE_NOT_READY");
            }

            try {
                // Set state before emitting LEVEL_STARTED.
                this.state = GAME_STATES.RUNNING;

                const started = scene.startLevel();

                if (!started) {
                    this.state = GAME_STATES.READY;

                    return this.failureResult("START_REJECTED");
                }

                return this.successResult();

            } catch {
                this.state = GAME_STATES.FAILED;

                return this.failureResult("START_FAILED");
            }
        });
    }


    /**
     * Pause the currently running level.
     */
    pauseLevel() {
        return this.enqueueCommand(async () => {
            if (this.state !== GAME_STATES.RUNNING) {
                return this.failureResult("INVALID_STATE");
            }

            if (!this.game || !this.activeSceneKey) {
                return this.failureResult("GAME_NOT_AVAILABLE");
            }

            const scene = this.game.scene.getScene(
                this.activeSceneKey
            );

            if (
                !scene ||
                !this.game.scene.isActive(this.activeSceneKey)
            ) {
                return this.failureResult("SCENE_NOT_AVAILABLE");
            }

            const pausePromise = new Promise(resolve => {
                scene.events.once(
                    Phaser.Scenes.Events.PAUSE,
                    resolve
                );
            });

            this.game.scene.pause(this.activeSceneKey);

            await pausePromise;

            this.state = GAME_STATES.PAUSED;

            eventBus.emit(GAME_EVENTS.GAME_PAUSED, {
                levelId: this.levelId,
                attemptId: this.attemptId,
                data: {}
            });

            return this.successResult();
        });
    }



    /**
     * Resume the currently paused level.
     */
    resumeLevel() {
        return this.enqueueCommand(async () => {
            if (this.state !== GAME_STATES.PAUSED) {
                return this.failureResult("INVALID_STATE");
            }

            if (!this.game || !this.activeSceneKey) {
                return this.failureResult("GAME_NOT_AVAILABLE");
            }

            const scene = this.game.scene.getScene(
                this.activeSceneKey
            );

            if (!scene) {
                return this.failureResult("SCENE_NOT_AVAILABLE");
            }

            const resumePromise = new Promise(resolve => {
                scene.events.once(
                    Phaser.Scenes.Events.RESUME,
                    resolve
                );
            });

            this.game.scene.resume(this.activeSceneKey);

            await resumePromise;

            this.state = GAME_STATES.RUNNING;

            eventBus.emit(GAME_EVENTS.GAME_RESUMED, {
                levelId: this.levelId,
                attemptId: this.attemptId,
                data: {}
            });

            return this.successResult();
        });
    }


    /**
     * Restart the current level with a fresh attempt.
     */
    restartLevel() {
        return this.enqueueCommand(async () => {
            const allowedStates = [
                GAME_STATES.RUNNING,
                GAME_STATES.PAUSED,
                GAME_STATES.FAILED
            ];

            if (!allowedStates.includes(this.state)) {
                return this.failureResult("INVALID_STATE");
            }

            if (!this.game || !this.activeSceneKey) {
                return this.failureResult("GAME_NOT_AVAILABLE");
            }

            const levelId = this.levelId;
            const initialData = structuredClone(
                this.originalInitialData
            );
            const sceneKey = this.activeSceneKey;

            const scene = this.game.scene.getScene(sceneKey);

            if (!scene) {
                return this.failureResult("SCENE_NOT_AVAILABLE");
            }

            // Stop the previous attempt and wait for cleanup.
            // Stop the previous attempt and wait for cleanup.
            if (
                this.game.scene.isActive(sceneKey) ||
                this.game.scene.isPaused(sceneKey)
            ) {
                const shutdownPromise = new Promise(resolve => {
                    scene.events.once(
                        Phaser.Scenes.Events.SHUTDOWN,
                        resolve
                    );
                });

                this.game.scene.stop(sceneKey);

                await shutdownPromise;
            }

            // Do not start a new attempt if cleanup failed.
            if (scene.cleanupErrors?.length > 0) {
                this.state = GAME_STATES.FAILED;

                return this.failureResult("CLEANUP_FAILED");
            }

            eventBus.emit(GAME_EVENTS.LEVEL_DESTROYED, {
                levelId,
                attemptId: this.attemptId,
                data: {}
            });

            // Reset the previous attempt.
            this.state = GAME_STATES.DESTROYED;
            this.levelId = null;
            this.attemptId = null;
            this.initialData = null;
            this.originalInitialData = null;
            this.activeSceneKey = null;

            // Load a fresh attempt using the same Phaser instance.
            return this.loadLevelInternal({
                levelId,
                initialData
            });
        });
    }



    /**
     * Destroy the current level and Phaser instance.
     */
    destroyLevel() {
        if (this.state === GAME_STATES.LOADING) {
            this.loadCancellationRequested = true;

            const error = new Error("Level loading was cancelled");
            error.code = "LOAD_CANCELLED";

            this.rejectLevelReady?.(error);
        }
        return this.enqueueCommand(async () => {
            if (!this.game) {
                if (this.state === GAME_STATES.DESTROYED) {
                    return this.successResult();
                }

                return this.failureResult("GAME_NOT_AVAILABLE");
            }

            const game = this.game;
            const sceneKey = this.activeSceneKey;
            const levelId = this.levelId;
            const attemptId = this.attemptId;

            try {
                if (sceneKey) {
                    const scene = game.scene.getScene(sceneKey);

                    if (
                        scene &&
                        (
                            game.scene.isActive(sceneKey) ||
                            game.scene.isPaused(sceneKey)
                        )
                    ) {
                        const shutdownPromise = new Promise(resolve => {
                            scene.events.once(
                                Phaser.Scenes.Events.SHUTDOWN,
                                resolve
                            );
                        });

                        game.scene.stop(sceneKey);

                        await shutdownPromise;
                    }

                    if (scene?.cleanupErrors?.length > 0) {
                        this.state = GAME_STATES.FAILED;

                        return this.failureResult("CLEANUP_FAILED");
                    }
                }

                // Notify React after successful scene cleanup.
                if (levelId !== null && attemptId !== null) {
                    eventBus.emit(GAME_EVENTS.LEVEL_DESTROYED, {
                        levelId,
                        attemptId,
                        data: {}
                    });
                }

                this.unregisterListeners();

                // Wait for the actual Phaser destruction.
                const destroyPromise = new Promise(resolve => {
                    game.events.once(
                        Phaser.Core.Events.DESTROY,
                        resolve
                    );
                });

                game.destroy(true);

                await destroyPromise;

                this.levelId = null;
                this.attemptId = null;
                this.initialData = null;
                this.originalInitialData = null;
                this.activeSceneKey = null;
                this.state = GAME_STATES.DESTROYED;

                return this.successResult();

            } catch {
                this.state = GAME_STATES.FAILED;

                return this.failureResult("DESTROY_FAILED");
            }
        });
    }


    /**
     * Return a standardized command result.
     */
    successResult() {
        return {
            ok: true,
            ...this.getState()
        };
    }

    failureResult(code) {
        return {
            ok: false,
            code,
            ...this.getState()
        };
    }

    createLevelReadyPromise() {
        this.levelReadyPromise = new Promise((resolve, reject) => {
            this.resolveLevelReady = resolve;
            this.rejectLevelReady = reject;
        });

        return this.levelReadyPromise;
    }
}
