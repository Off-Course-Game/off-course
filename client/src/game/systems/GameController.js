import Phaser from "phaser";

import { createGameConfig } from "../config/gameConfig.js";
import { AudioManager } from "./AudioManager.js";
import {
    normalizeGameSettings,
    getGameSettings,
    setGameSettings,
    subscribeGameSettings
} from "../config/gameSettings.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { GAME_STATES } from "../config/gameStates.js";
import { eventBus } from "../utils/eventBus.js";
import {
    getSceneKey,
    isValidLevelId
} from "../config/levelRegistry.js";
import { BootScene } from "../scenes/BootScene.js";
import { PreloadScene } from "../scenes/PreloadScene.js";

const SCENE_SHUTDOWN_TIMEOUT_MS = 5000;

/**
 * Shared controller for the Phaser game lifecycle.
 * React communicates with Phaser through this controller.
 */
export class GameController {
    constructor({ parent, scenes, displayLevelId }) {
        if (!parent) {
            throw new Error("A game parent element is required");
        }

        if (!scenes || typeof scenes !== "object") {
            throw new Error("A scene registry is required");
        }

        this.parent = parent;
        this.scenes = scenes;
        this.displayLevelId = displayLevelId;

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
        this.loadFailureReported = false;
        this.resumeInProgress = false;
        this.listenersRegistered = false;

        this.audioManager = null;
        this.audioSettingsUnsubscribe = null;

        this.handleLevelReady =
            this.handleLevelReady.bind(this);

        this.handleLevelLoadFailed =
            this.handleLevelLoadFailed.bind(this);

        this.handleLevelCompleted =
            this.handleLevelCompleted.bind(this);

        this.handleLevelFailed =
            this.handleLevelFailed.bind(this);
    }

    stopSceneAndWaitForShutdown(game, scene, sceneKey) {
        return new Promise((resolve, reject) => {
            const shutdownEvent = Phaser.Scenes.Events.SHUTDOWN;

            let timeoutId;
            let settled = false;

            const finish = (error = null) => {
                if (settled) {
                    return;
                }

                settled = true;

                clearTimeout(timeoutId);
                scene.events.off(shutdownEvent, onShutdown);

                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            };

            const onShutdown = () => finish();

            scene.events.once(shutdownEvent, onShutdown);

            timeoutId = setTimeout(() => {
                finish(
                    new Error(
                        `Timed out waiting for ${sceneKey} shutdown`
                    )
                );
            }, SCENE_SHUTDOWN_TIMEOUT_MS);

            try {
                game.scene.stop(sceneKey);
            } catch (error) {
                finish(error);
            }
        });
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

        eventBus.on(
            GAME_EVENTS.LEVEL_COMPLETED,
            this.handleLevelCompleted
        );

        eventBus.on(
            GAME_EVENTS.LEVEL_FAILED,
            this.handleLevelFailed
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

        eventBus.off(
            GAME_EVENTS.LEVEL_COMPLETED,
            this.handleLevelCompleted
        );

        eventBus.off(
            GAME_EVENTS.LEVEL_FAILED,
            this.handleLevelFailed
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

        this.loadFailureReported = true;

        const error = new Error(
            event.data?.message || "Level failed to load"
        );

        error.code = event.data?.code;

        this.rejectLevelReady?.(error);
    }

    handleLevelCompleted(event) {
        this.handleLevelOutcome(
            event,
            GAME_STATES.COMPLETED
        );
    }

    handleLevelFailed(event) {
        this.handleLevelOutcome(
            event,
            GAME_STATES.FAILED
        );
    }

    handleLevelOutcome(event, nextState) {
        if (!this.isCurrentAttempt(event)) {
            return;
        }

        const isResumingActiveScene =
            this.state === GAME_STATES.PAUSED &&
            this.resumeInProgress &&
            this.activeSceneKey !== null &&
            this.game?.scene.isActive(this.activeSceneKey);

        if (
            this.state !== GAME_STATES.RUNNING &&
            !isResumingActiveScene
        ) {
            return;
        }

        this.state = nextState;

        const attempt = {
            levelId: this.levelId,
            attemptId: this.attemptId
        };

        this.enqueueCommand(
            () => this.freezeTerminalScene(attempt, nextState)
        ).catch(error => {
            console.error("Failed to freeze terminal scene:", error);
        });
    }

    async freezeTerminalScene(attempt, terminalState) {
        if (
            !this.isCurrentAttempt(attempt) ||
            this.state !== terminalState
        ) {
            return;
        }

        const game = this.game;
        const sceneKey = this.activeSceneKey;

        if (
            !game ||
            !sceneKey ||
            !game.scene.isActive(sceneKey)
        ) {
            return;
        }

        const scene = game.scene.getScene(sceneKey);

        if (!scene) {
            return;
        }

        let onPaused;

        const pausePromise = new Promise(resolve => {
            onPaused = resolve;

            scene.events.once(
                Phaser.Scenes.Events.PAUSE,
                onPaused
            );
        });

        try {
            game.scene.pause(sceneKey);

            await pausePromise;
        } finally {
            scene.events.off(
                Phaser.Scenes.Events.PAUSE,
                onPaused
            );
        }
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
                createGameConfig(this.parent, [
                    BootScene,
                    PreloadScene
                ], this.displayLevelId)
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

        if (!this.audioManager) {
            this.audioManager = new AudioManager(
                this.game.sound,
                getGameSettings()
            );
        }

        if (!this.audioSettingsUnsubscribe) {
            this.audioSettingsUnsubscribe =
                subscribeGameSettings(settings => {
                    this.audioManager?.applySettings(settings);
                });
        }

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
                shipState.shipIntegrity <= 0 ||
                shipState.shipIntegrity > 100
            ) {
                return this.failureResult("INVALID_SHIP_STATE");
            }
        } else if (Object.keys(initialData).length !== 0) {
            return this.failureResult("INVALID_INITIAL_DATA");
        }

        const sceneKey = getSceneKey(levelId);

        if (
            !sceneKey ||
            typeof this.scenes[sceneKey] !== "function"
        ) {
            return this.failureResult("SCENE_NOT_REGISTERED");
        }

        const isInitialLoad =
            this.state === GAME_STATES.DESTROYED;

        const isNextLevelTransition =
            this.state === GAME_STATES.COMPLETED;

        if (!isInitialLoad && !isNextLevelTransition) {
            return this.failureResult("INVALID_STATE");
        }

        if (isNextLevelTransition) {
            const cleanupResult = await this.cleanupCompletedLevel();

            if (!cleanupResult.ok) {
                return cleanupResult;
            }
        }

        // Prepare the new attempt
        this.levelId = levelId;
        this.attemptId = this.createAttemptId();
        this.loadCancellationRequested = false;
        this.loadFailureReported = false;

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

        let sceneStartRequested = false;

        try {
            // Ensure that the single Phaser instance exists
            const gameInitialization = this.ensureGame();

            await Promise.race([
                gameInitialization,
                readyPromise.then(() => gameInitialization)
            ]);

            if (this.loadCancellationRequested) {
                const error = new Error("Level loading was cancelled");
                error.code = "LOAD_CANCELLED";
                throw error;
            }

            // Start the selected scene
            sceneStartRequested = true;

            const scene = this.game.scene.getScene(sceneKey);

            if (scene && typeof scene.setAudioManager === "function") {
                scene.setAudioManager(this.audioManager);
            }

            this.game.scene.start(sceneKey, {
                levelId: this.levelId,
                attemptId: this.attemptId,
                initialData: structuredClone(this.initialData)
            });

            // Wait for LEVEL_READY
            await readyPromise;

            return this.successResult();

        } catch (error) {
            // Cancellation before scene startup.
            // Let the queued destroy command finish engine cleanup.
            if (
                error?.code === "LOAD_CANCELLED" &&
                !sceneStartRequested
            ) {
                return this.failureResult("LOAD_CANCELLED");
            }

            // Report controller-detected loading failures
            // without duplicating a scene-reported failure.
            if (
                !this.loadFailureReported &&
                error?.code !== "LOAD_CANCELLED"
            ) {
                this.loadFailureReported = true;

                eventBus.emit(
                    GAME_EVENTS.LEVEL_LOAD_FAILED,
                    {
                        levelId: this.levelId,
                        attemptId: this.attemptId,
                        data: {
                            code: error?.code || "LEVEL_LOAD_FAILED",
                            message: error?.message || "Level failed to load"
                        }
                    }
                );
            }

            const game = this.game;
            const scene = game?.scene.getScene(sceneKey);

            // Stop the failed scene and wait for cleanup.
            if (
                game &&
                scene &&
                (
                    game.scene.isActive(sceneKey) ||
                    game.scene.isPaused(sceneKey)
                )
            ) {
                try {
                    await this.stopSceneAndWaitForShutdown(
                        game,
                        scene,
                        sceneKey
                    );
                } catch {
                    // Keep the failed attempt available for a later
                    // cleanup/restart attempt. Do not report DESTROYED.
                    this.state = GAME_STATES.FAILED;

                    return this.failureResult("CLEANUP_FAILED");
                }
            }

            // Do not report DESTROYED if scene cleanup failed.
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
     * Clean up a completed level before loading the next one.
     * Keeps the existing Phaser instance alive.
     */
    async cleanupCompletedLevel() {
        const game = this.game;
        const sceneKey = this.activeSceneKey;
        const previousLevelId = this.levelId;
        const previousAttemptId = this.attemptId;

        if (!game || !sceneKey) {
            return this.failureResult("GAME_NOT_AVAILABLE");
        }

        const scene = game.scene.getScene(sceneKey);

        if (!scene) {
            return this.failureResult("SCENE_NOT_AVAILABLE");
        }

        try {
            if (
                game.scene.isActive(sceneKey) ||
                game.scene.isPaused(sceneKey)
            ) {
                await this.stopSceneAndWaitForShutdown(
                    game,
                    scene,
                    sceneKey
                );
            }
        } catch {
            this.state = GAME_STATES.FAILED;

            return this.failureResult("CLEANUP_FAILED");
        }

        if (scene.cleanupErrors?.length > 0) {
            this.state = GAME_STATES.FAILED;

            return this.failureResult("CLEANUP_FAILED");
        }

        eventBus.emit(GAME_EVENTS.LEVEL_DESTROYED, {
            levelId: previousLevelId,
            attemptId: previousAttemptId,
            data: {}
        });

        // Reset the previous level, not the Phaser engine.
        this.state = GAME_STATES.DESTROYED;
        this.levelId = null;
        this.attemptId = null;
        this.initialData = null;
        this.originalInitialData = null;
        this.activeSceneKey = null;

        return this.successResult();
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

            // Preserve an outcome received while pause was pending.
            if (this.state !== GAME_STATES.RUNNING) {
                return this.failureResult("INVALID_STATE");
            }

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

            this.resumeInProgress = true;

            try {
                this.game.scene.resume(this.activeSceneKey);

                await resumePromise;

                // Preserve an outcome received during resume.
                if (this.state !== GAME_STATES.PAUSED) {
                    return this.failureResult("INVALID_STATE");
                }

                this.state = GAME_STATES.RUNNING;

                eventBus.emit(GAME_EVENTS.GAME_RESUMED, {
                    levelId: this.levelId,
                    attemptId: this.attemptId,
                    data: {}
                });

                return this.successResult();
            } finally {
                this.resumeInProgress = false;
            }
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

            const game = this.game;
            const levelId = this.levelId;
            const initialData = structuredClone(
                this.originalInitialData
            );
            const sceneKey = this.activeSceneKey;

            const scene = game.scene.getScene(sceneKey);

            if (!scene) {
                return this.failureResult("SCENE_NOT_AVAILABLE");
            }

            // Stop the previous attempt exactly once and wait for cleanup.
            if (
                game.scene.isActive(sceneKey) ||
                game.scene.isPaused(sceneKey)
            ) {
                try {
                    await this.stopSceneAndWaitForShutdown(
                        game,
                        scene,
                        sceneKey
                    );
                } catch {
                    this.state = GAME_STATES.FAILED;

                    return this.failureResult("CLEANUP_FAILED");
                }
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
                // Wait for engine initialization before destroying it.
                await this.gameReadyPromise;

                if (sceneKey) {
                    const scene = game.scene.getScene(sceneKey);

                    if (
                        scene &&
                        (
                            game.scene.isActive(sceneKey) ||
                            game.scene.isPaused(sceneKey)
                        )
                    ) {
                        try {
                            await this.stopSceneAndWaitForShutdown(
                                game,
                                scene,
                                sceneKey
                            );
                        } catch {
                            this.state = GAME_STATES.FAILED;

                            return this.failureResult("CLEANUP_FAILED");
                        }
                    }

                    if (scene?.cleanupErrors?.length > 0) {
                        this.state = GAME_STATES.FAILED;

                        return this.failureResult("CLEANUP_FAILED");
                    }
                }

                this.unregisterListeners();

                // Wait for the actual Phaser destruction.
                const destroyPromise = new Promise(resolve => {
                    game.events.once(
                        Phaser.Core.Events.DESTROY,
                        resolve
                    );
                });

                this.audioSettingsUnsubscribe?.();
                this.audioSettingsUnsubscribe = null;

                this.audioManager?.destroy();
                this.audioManager = null;

                game.destroy(true);

                await destroyPromise;

                this.levelId = null;
                this.attemptId = null;
                this.initialData = null;
                this.originalInitialData = null;
                this.activeSceneKey = null;
                this.state = GAME_STATES.DESTROYED;

                // Notify React after successful scene cleanup.
                if (levelId !== null && attemptId !== null) {
                    eventBus.emit(GAME_EVENTS.LEVEL_DESTROYED, {
                        levelId,
                        attemptId,
                        data: {}
                    });
                }

                return this.successResult();

            } catch {
                this.state = GAME_STATES.FAILED;

                return this.failureResult("DESTROY_FAILED");
            }
        });
    }

    performLevelAction(action, data = {}) {
        const attemptId = this.attemptId;

        return this.enqueueCommand(async () => {
            if (
                this.state !== GAME_STATES.RUNNING ||
                this.attemptId !== attemptId
            ) {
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
                typeof scene.handleLevelAction !== "function"
            ) {
                return this.failureResult("SCENE_NOT_AVAILABLE");
            }

            try {
                const accepted = scene.handleLevelAction(action, data);

                return accepted === true
                    ? this.successResult()
                    : this.failureResult("LEVEL_ACTION_REJECTED");
            } catch (error) {
                console.error(error);
                return this.failureResult("LEVEL_ACTION_FAILED");
            }
        });
    }

    /**
     * Apply audio settings to the AudioManager and persist them.
     */
    applySettings(settings) {
        const saved = setGameSettings(normalizeGameSettings(settings));

        if (!this.audioManager) {
            return { ok: false, code: "GAME_NOT_READY", settings: saved };
        }

        this.audioManager.applySettings(saved);

        return { ok: true, settings: saved };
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
