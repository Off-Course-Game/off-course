import Phaser from "phaser";
import { GAME_EVENTS } from "../config/gameEvents.js";

vi.mock("phaser", () => {
    class MockEventEmitter {
        constructor() {
            this.listeners = new Map();
        }

        on(event, callback, context) {
            return this.addListener(event, callback, context, false);
        }

        once(event, callback, context) {
            return this.addListener(event, callback, context, true);
        }

        addListener(event, callback, context, once) {
            const listeners = this.listeners.get(event) || [];

            listeners.push({ callback, context, once });
            this.listeners.set(event, listeners);

            return this;
        }

        off(event, callback, context) {
            const listeners = this.listeners.get(event) || [];

            this.listeners.set(
                event,
                listeners.filter(listener =>
                    listener.callback !== callback ||
                    listener.context !== context
                )
            );

            return this;
        }

        emit(event, ...args) {
            const listeners = [...(this.listeners.get(event) || [])];

            for (const listener of listeners) {
                if (listener.once) {
                    this.off(
                        event,
                        listener.callback,
                        listener.context
                    );
                }

                listener.callback.apply(listener.context, args);
            }

            return listeners.length > 0;
        }

        removeAllListeners() {
            this.listeners.clear();
            return this;
        }
    }

    class MockScene {
        constructor(config = {}) {
            this.sys = {
                settings: config
            };
        }
    }

    class MockGame {
        static instances = [];

        constructor(config) {
            this.config = config;
            this.sound = { add: vi.fn() };
            this.events = new MockEventEmitter();

            this.registeredScenes = new Map();
            this.startedScenes = [];

            this.activeScenes = new Set();
            this.pausedScenes = new Set();

            this.scene = {
                add: (key, SceneClass, autoStart) => {
                    this.registeredScenes.set(key, {
                        SceneClass,
                        autoStart
                    });
                },

                start: (key, data) => {
                    const registration = this.registeredScenes.get(key);

                    if (!registration) {
                        throw new Error(`Scene not registered: ${key}`);
                    }

                    const scene = new registration.SceneClass();

                    scene.events = new MockEventEmitter();
                    scene.cleanupErrors = [];

                    this.startedScenes.push({ key, data, scene });
                    this.activeScenes.add(key);
                },

                getScene: (key) => {
                    return this.startedScenes
                        .findLast(item => item.key === key)?.scene;
                },

                isActive: (key) => this.activeScenes.has(key),

                isPaused: (key) => this.pausedScenes.has(key),

                stop: (key) => {
                    const scene = this.scene.getScene(key);

                    scene?.events.emit("shutdown");

                    this.activeScenes.delete(key);
                    this.pausedScenes.delete(key);
                },

                pause: (key) => {
                    this.activeScenes.delete(key);
                    this.pausedScenes.add(key);

                    this.scene.getScene(key)?.events.emit("pause");
                },

                resume: (key) => {
                    this.pausedScenes.delete(key);
                    this.activeScenes.add(key);

                    this.scene.getScene(key)?.events.emit("resume");
                }
            };

            MockGame.instances.push(this);
        }

        destroy() {
            this.events.emit("destroy");
        }
    }

    return {
        default: {
            Game: MockGame,
            Scene: MockScene,
            AUTO: "AUTO",

            Scale: {
                FIT: "FIT",
                CENTER_BOTH: "CENTER_BOTH"
            },

            Events: {
                EventEmitter: MockEventEmitter
            },

            Core: {
                Events: {
                    READY: "ready",
                    DESTROY: "destroy"
                }
            },

            Scenes: {
                Events: {
                    SHUTDOWN: "shutdown",
                    DESTROY: "destroy",
                    PAUSE: "pause",
                    RESUME: "resume"
                }
            }
        }
    };
});

import { afterEach, describe, expect, it, vi } from "vitest";

import { GameController } from "./GameController.js";
import { GAME_STATES } from "../config/gameStates.js";
import { eventBus } from "../utils/eventBus.js";

class TestScene {
    constructor() {
        this.startLevel = vi.fn(() => true);
    }
}

describe("GameController initialization and validation", () => {
    let controller;

    const parent = {};

    const scenes = {
        TownScene: TestScene,
        ShipRepairScene: TestScene,
        SeaScene: TestScene,
        FortressScene: TestScene,
        CaveScene: TestScene
    };

    function createController() {
        controller = new GameController({
            parent,
            scenes
        });

        return controller;
    }

    async function createRunningLevel() {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const result = await controller.startLevel();

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.RUNNING);

        return game;
    }

    afterEach(() => {
        Phaser.Game.instances.length = 0;
        eventBus.removeAllListeners();
        controller = null;
    });

    it("creates a controller with the initial DESTROYED state", () => {
        createController();

        expect(controller.getState()).toEqual({
            state: GAME_STATES.DESTROYED,
            levelId: null,
            attemptId: null
        });

        expect(controller.game).toBeNull();
        expect(controller.activeSceneKey).toBeNull();
    });

    it("requires a parent element", () => {
        expect(() => {
            new GameController({
                parent: null,
                scenes
            });
        }).toThrow("A game parent element is required");
    });

    it("requires a scene registry", () => {
        expect(() => {
            new GameController({
                parent,
                scenes: null
            });
        }).toThrow("A scene registry is required");
    });

    it("returns a frozen state snapshot", () => {
        createController();

        const snapshot = controller.getState();

        expect(Object.isFrozen(snapshot)).toBe(true);

        controller.state = GAME_STATES.READY;

        expect(snapshot.state).toBe(GAME_STATES.DESTROYED);
        expect(controller.getState().state).toBe(GAME_STATES.READY);
    });

    it("rejects invalid level start data", async () => {
        createController();

        const result = await controller.loadLevel(null);

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_DATA");
        expect(result.state).toBe(GAME_STATES.DESTROYED);
    });

    it("rejects an invalid level ID", async () => {
        createController();

        const result = await controller.loadLevel({
            levelId: 6,
            initialData: {}
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_LEVEL_ID");
    });

    it("rejects invalid initial data", async () => {
        createController();

        const result = await controller.loadLevel({
            levelId: 1,
            initialData: null
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_INITIAL_DATA");
    });

    it("rejects invalid ship state for level 3", async () => {
        createController();

        const result = await controller.loadLevel({
            levelId: 3,
            initialData: {
                shipState: {
                    shipIntegrity: "85"
                }
            }
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_SHIP_STATE");
    });

    it("rejects unexpected initial data for level 1", async () => {
        createController();

        const result = await controller.loadLevel({
            levelId: 1,
            initialData: {
                unexpected: true
            }
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_INITIAL_DATA");
    });

    it("rejects loading a new level when another attempt is active", async () => {
        createController();

        controller.state = GAME_STATES.READY;

        const result = await controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_STATE");
        expect(result.state).toBe(GAME_STATES.READY);
    });

    it("rejects ship integrity below zero", async () => {
        createController();

        const result = await controller.loadLevel({
            levelId: 3,
            initialData: {
                shipState: {
                    shipIntegrity: -1
                }
            }
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_SHIP_STATE");
    });

    it("rejects ship integrity above 100", async () => {
        createController();

        const result = await controller.loadLevel({
            levelId: 3,
            initialData: {
                shipState: {
                    shipIntegrity: 101
                }
            }
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_SHIP_STATE");
    });

    it("accepts ship integrity at the boundaries", async () => {
        const boundaryController = new GameController({
            parent,
            scenes: {}
        });

        for (const value of [0.01, 100]) {
            const result = await boundaryController.loadLevel({
                levelId: 3,
                initialData: {
                    shipState: {
                        shipIntegrity: value
                    }
                }
            });

            expect(result.code).toBe("SCENE_NOT_REGISTERED");
        }
    });

    it("loads a level and waits for LEVEL_READY", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        // Wait until Phaser is created.
        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        expect(controller.getState().state).toBe(
            GAME_STATES.LOADING
        );

        // Simulate Phaser initialization.
        game.events.emit("ready");

        // Wait until the scene is started.
        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const startedScene = game.startedScenes[0];

        expect(startedScene.key).toBe("TownScene");

        expect(startedScene.data).toEqual({
            levelId: 1,
            attemptId: controller.attemptId,
            initialData: {}
        });

        expect(controller.getState().state).toBe(
            GAME_STATES.LOADING
        );

        // Simulate the scene reporting READY.
        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await loadPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);
        expect(controller.getState().state).toBe(
            GAME_STATES.READY
        );
    });

    it("ignores LEVEL_READY from a different attempt", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: "wrong-attempt-id",
            data: {
                status: GAME_STATES.READY
            }
        });

        // The wrong attempt must not complete loading.
        expect(controller.getState().state).toBe(
            GAME_STATES.LOADING
        );

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await loadPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);
    });

    it("creates only one Phaser instance when ensureGame is called multiple times", async () => {
        createController();

        const firstCall = controller.ensureGame();
        const secondCall = controller.ensureGame();

        expect(Phaser.Game.instances).toHaveLength(1);

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await Promise.all([firstCall, secondCall]);

        expect(Phaser.Game.instances).toHaveLength(1);
        expect(controller.game).toBe(game);

        expect(game.registeredScenes.size).toBe(5);
    });

    it("handles LEVEL_LOAD_FAILED and cleans up the failed attempt", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const attemptId = controller.attemptId;
        const scene = game.scene.getScene("TownScene");

        eventBus.emit(GAME_EVENTS.LEVEL_LOAD_FAILED, {
            levelId: 1,
            attemptId,
            data: {
                code: "ASSET_LOAD_FAILED",
                message: "Failed to load scene assets"
            }
        });

        const result = await loadPromise;

        expect(result.ok).toBe(false);
        expect(result.code).toBe("ASSET_LOAD_FAILED");

        // The one-shot SHUTDOWN listener must not leak after cleanup.
        expect(scene.events.listeners.get("shutdown")).toHaveLength(0);

        expect(controller.getState().state).toBe(
            GAME_STATES.DESTROYED
        );

        expect(controller.levelId).toBeNull();
        expect(controller.attemptId).toBeNull();
    });

    it("keeps the attempt FAILED when cleanup times out after a load failure", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const scene = game.scene.getScene("TownScene");

        const stopSpy = vi.spyOn(game.scene, "stop")
            .mockImplementation(() => { });

        vi.useFakeTimers();

        try {
            eventBus.emit(GAME_EVENTS.LEVEL_LOAD_FAILED, {
                levelId: 1,
                attemptId: controller.attemptId,
                data: {
                    code: "ASSET_LOAD_FAILED",
                    message: "Failed to load scene assets"
                }
            });

            // Let the load promise enter its cleanup wait.
            await Promise.resolve();

            expect(stopSpy).toHaveBeenCalledOnce();

            await vi.advanceTimersByTimeAsync(5000);

            const result = await loadPromise;

            expect(result.ok).toBe(false);
            expect(result.code).toBe("CLEANUP_FAILED");
            expect(result.state).toBe(GAME_STATES.FAILED);
            expect(controller.levelId).toBe(1);
            expect(controller.listenersRegistered).toBe(true);

            expect(scene.events.listeners.get("shutdown"))
                .toHaveLength(0);

        } finally {
            vi.useRealTimers();
        }
    });

    it("ignores LEVEL_READY from a different level", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 2,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        expect(controller.getState().state).toBe(
            GAME_STATES.LOADING
        );

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await loadPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);
    });

    it("starts a level after it reaches READY", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const scene = game.scene.getScene("TownScene");

        const result = await controller.startLevel();

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.RUNNING);

        expect(scene.startLevel).toHaveBeenCalledTimes(1);

        expect(controller.getState().state).toBe(
            GAME_STATES.RUNNING
        );
    });

    it("returns to READY when the scene rejects starting", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const scene = game.scene.getScene("TownScene");

        scene.startLevel.mockReturnValue(false);

        const result = await controller.startLevel();

        expect(result.ok).toBe(false);
        expect(result.code).toBe("START_REJECTED");
        expect(result.state).toBe(GAME_STATES.READY);

        expect(scene.startLevel).toHaveBeenCalledTimes(1);
    });

    it("sets FAILED when scene start throws an error", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const scene = game.scene.getScene("TownScene");

        scene.startLevel.mockImplementation(() => {
            throw new Error("Start failed");
        });

        const result = await controller.startLevel();

        expect(result.ok).toBe(false);
        expect(result.code).toBe("START_FAILED");
        expect(result.state).toBe(GAME_STATES.FAILED);
    });

    it("pauses a running level and emits GAME_PAUSED", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        await controller.startLevel();

        const scene = game.scene.getScene("TownScene");
        const attemptId = controller.attemptId;

        const pausedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.GAME_PAUSED,
            pausedListener
        );

        const result = await controller.pauseLevel();

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.PAUSED);

        expect(game.scene.isPaused("TownScene")).toBe(true);
        expect(game.scene.isActive("TownScene")).toBe(false);

        expect(pausedListener).toHaveBeenCalledTimes(1);

        expect(pausedListener).toHaveBeenCalledWith({
            levelId: 1,
            attemptId,
            data: {}
        });

        expect(scene.events.listeners.get("pause")).toBeDefined();
    });

    it("rejects pausing a level that is not running", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const result = await controller.pauseLevel();

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_STATE");
        expect(result.state).toBe(GAME_STATES.READY);

        expect(game.scene.isPaused("TownScene")).toBe(false);
    });

    it("resumes a paused level and emits GAME_RESUMED", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const attemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        await controller.startLevel();
        await controller.pauseLevel();

        const resumedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.GAME_RESUMED,
            resumedListener
        );

        const result = await controller.resumeLevel();

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.RUNNING);

        expect(game.scene.isActive("TownScene")).toBe(true);
        expect(game.scene.isPaused("TownScene")).toBe(false);

        expect(controller.attemptId).toBe(attemptId);

        expect(resumedListener).toHaveBeenCalledTimes(1);

        expect(resumedListener).toHaveBeenCalledWith({
            levelId: 1,
            attemptId,
            data: {}
        });
    });

    it("rejects resuming a level that is not paused", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const resumedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.GAME_RESUMED,
            resumedListener
        );

        const result = await controller.resumeLevel();

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_STATE");
        expect(result.state).toBe(GAME_STATES.READY);

        expect(resumedListener).not.toHaveBeenCalled();
    });

    it("restarts a level with a fresh attempt and original initial data", async () => {
        createController();

        const originalInitialData = {
            shipState: {
                shipIntegrity: 85
            }
        };

        const loadPromise = controller.loadLevel({
            levelId: 3,
            initialData: originalInitialData
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const firstScene = game.startedScenes[0].scene;
        const firstAttemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 3,
            attemptId: firstAttemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;
        await controller.startLevel();

        const shutdownListener = vi.fn();
        const stopSpy = vi.spyOn(game.scene, "stop");

        firstScene.events.once("shutdown", shutdownListener);

        const destroyedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_DESTROYED,
            destroyedListener
        );

        const restartPromise = controller.restartLevel();

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(2);
        });

        const secondScene = game.startedScenes[1];

        expect(shutdownListener).toHaveBeenCalledTimes(1);
        expect(stopSpy).toHaveBeenCalledTimes(1);

        expect(destroyedListener).toHaveBeenCalledWith({
            levelId: 3,
            attemptId: firstAttemptId,
            data: {}
        });

        expect(secondScene.key).toBe("SeaScene");

        expect(secondScene.data.initialData).toEqual(
            originalInitialData
        );

        expect(secondScene.data.attemptId).not.toBe(
            firstAttemptId
        );

        expect(Phaser.Game.instances).toHaveLength(1);

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 3,
            attemptId: secondScene.data.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await restartPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);

        expect(controller.attemptId).toBe(
            secondScene.data.attemptId
        );
    });

    it("restarts a paused level with a fresh attempt", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const firstAttemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: firstAttemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;
        await controller.startLevel();

        const pauseResult = await controller.pauseLevel();

        expect(pauseResult.ok).toBe(true);
        expect(controller.getState().state).toBe(
            GAME_STATES.PAUSED
        );

        const restartPromise = controller.restartLevel();

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(2);
        });

        const secondScene = game.startedScenes[1];

        expect(secondScene.data.attemptId).not.toBe(
            firstAttemptId
        );

        expect(secondScene.data.initialData).toEqual({});

        expect(Phaser.Game.instances).toHaveLength(1);

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: secondScene.data.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await restartPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);

        expect(controller.attemptId).toBe(
            secondScene.data.attemptId
        );
    });

    it("restarts a failed level with a fresh attempt", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const firstScene = game.startedScenes[0].scene;
        const firstAttemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: firstAttemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        firstScene.startLevel = vi.fn(() => {
            throw new Error("Simulated gameplay failure");
        });

        const startResult = await controller.startLevel();

        expect(startResult.ok).toBe(false);
        expect(controller.getState().state).toBe(
            GAME_STATES.FAILED
        );

        const restartPromise = controller.restartLevel();

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(2);
        });

        const secondScene = game.startedScenes[1];

        expect(secondScene.data.attemptId).not.toBe(
            firstAttemptId
        );

        expect(secondScene.data.initialData).toEqual({});

        expect(Phaser.Game.instances).toHaveLength(1);

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: secondScene.data.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await restartPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);

        expect(controller.attemptId).toBe(
            secondScene.data.attemptId
        );
    });

    it("does not restart a level when the previous scene shutdown times out", async () => {
        const game = await createRunningLevel();

        const scene = game.scene.getScene("TownScene");
        const originalAttemptId = controller.attemptId;

        const stopSpy = vi.spyOn(game.scene, "stop")
            .mockImplementation(() => { });

        vi.useFakeTimers();

        try {
            const restartPromise = controller.restartLevel();

            // Let the queued restart enter the shutdown wait.
            await Promise.resolve();

            expect(stopSpy).toHaveBeenCalledOnce();

            await vi.advanceTimersByTimeAsync(5000);

            const result = await restartPromise;

            expect(result.ok).toBe(false);
            expect(result.code).toBe("CLEANUP_FAILED");
            expect(result.state).toBe(GAME_STATES.FAILED);

            expect(game.startedScenes).toHaveLength(1);
            expect(controller.attemptId).toBe(originalAttemptId);
            expect(controller.listenersRegistered).toBe(true);

            expect(scene.events.listeners.get("shutdown"))
                .toHaveLength(0);

        } finally {
            vi.useRealTimers();
        }
    });

    it("destroys the level and Phaser instance completely", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const scene = game.startedScenes[0].scene;
        const attemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        const shutdownListener = vi.fn();
        const stopSpy = vi.spyOn(game.scene, "stop");

        scene.events.once("shutdown", shutdownListener);

        const destroyedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_DESTROYED,
            destroyedListener
        );

        const destroySpy = vi.spyOn(game, "destroy");

        const result = await controller.destroyLevel();

        // Scene cleanup must stop the scene exactly once.
        expect(shutdownListener).toHaveBeenCalledTimes(1);
        expect(stopSpy).toHaveBeenCalledTimes(1);

        // Phaser destruction
        expect(destroySpy).toHaveBeenCalledTimes(1);
        expect(destroySpy).toHaveBeenCalledWith(true);

        // React notification
        expect(destroyedListener).toHaveBeenCalledTimes(1);

        expect(destroyedListener).toHaveBeenCalledWith({
            levelId: 1,
            attemptId,
            data: {}
        });

        // Controller state
        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.DESTROYED);

        expect(controller.game).toBeNull();
        expect(controller.levelId).toBeNull();
        expect(controller.attemptId).toBeNull();
        expect(controller.initialData).toBeNull();
        expect(controller.originalInitialData).toBeNull();
        expect(controller.activeSceneKey).toBeNull();

        expect(controller.listenersRegistered).toBe(false);
    });

    it("allows destroying an already destroyed game", async () => {
        createController();

        const result = await controller.destroyLevel();

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.DESTROYED);

        expect(controller.game).toBeNull();
        expect(controller.attemptId).toBeNull();

        expect(Phaser.Game.instances).toHaveLength(0);
    });

    it("destroys a paused level completely", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const scene = game.startedScenes[0].scene;
        const attemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        await controller.startLevel();
        await controller.pauseLevel();

        expect(controller.getState().state).toBe(
            GAME_STATES.PAUSED
        );

        const shutdownListener = vi.fn();

        scene.events.once("shutdown", shutdownListener);

        const destroySpy = vi.spyOn(game, "destroy");

        const result = await controller.destroyLevel();

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.DESTROYED);

        expect(shutdownListener).toHaveBeenCalledTimes(1);

        expect(destroySpy).toHaveBeenCalledTimes(1);
        expect(destroySpy).toHaveBeenCalledWith(true);

        expect(game.scene.isPaused("TownScene")).toBe(false);

        expect(controller.game).toBeNull();
        expect(controller.attemptId).toBeNull();
        expect(controller.listenersRegistered).toBe(false);
    });

    it("does not destroy Phaser when scene cleanup fails", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const scene = game.startedScenes[0].scene;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        await loadPromise;

        // Simulate a cleanup failure.
        scene.cleanupErrors.push(
            new Error("Cleanup failed")
        );

        const result = await controller.destroyLevel();

        expect(result.ok).toBe(false);
        expect(result.code).toBe("CLEANUP_FAILED");

        expect(controller.getState().state).toBe(
            GAME_STATES.FAILED
        );

        // Phaser must not be destroyed after failed cleanup.
        expect(game.events.listeners.get("destroy")?.length)
            .toBeGreaterThan(0);
    });

    it("does not destroy Phaser when scene shutdown times out", async () => {
        const game = await createRunningLevel();

        const scene = game.scene.getScene("TownScene");

        const stopSpy = vi.spyOn(game.scene, "stop")
            .mockImplementation(() => { });

        const destroySpy = vi.spyOn(game, "destroy");

        vi.useFakeTimers();

        try {
            const destroyPromise = controller.destroyLevel();

            // Let the queued destroy command pass engine readiness
            // and enter the shutdown wait.
            await Promise.resolve();
            await Promise.resolve();

            expect(stopSpy).toHaveBeenCalledOnce();

            await vi.advanceTimersByTimeAsync(5000);

            const result = await destroyPromise;

            expect(result.ok).toBe(false);
            expect(result.code).toBe("CLEANUP_FAILED");
            expect(result.state).toBe(GAME_STATES.FAILED);

            expect(destroySpy).not.toHaveBeenCalled();

            expect(controller.game).toBe(game);
            expect(controller.listenersRegistered).toBe(true);

            expect(scene.events.listeners.get("shutdown"))
                .toHaveLength(0);

        } finally {
            vi.useRealTimers();
        }
    });

    it("creates a new Phaser instance after destroying the previous game", async () => {
        createController();

        // Load the first level.
        const firstLoadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const firstGame = Phaser.Game.instances[0];

        firstGame.events.emit("ready");

        await vi.waitFor(() => {
            expect(firstGame.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const firstResult = await firstLoadPromise;

        expect(firstResult.ok).toBe(true);

        // Destroy the first game completely.
        const destroyResult = await controller.destroyLevel();

        expect(destroyResult.ok).toBe(true);

        expect(controller.getState().state).toBe(
            GAME_STATES.DESTROYED
        );

        expect(controller.game).toBeNull();

        // Load a new level after destruction.
        const secondLoadPromise = controller.loadLevel({
            levelId: 2,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(2);
        });

        const secondGame = Phaser.Game.instances[1];

        expect(secondGame).not.toBe(firstGame);

        secondGame.events.emit("ready");

        await vi.waitFor(() => {
            expect(secondGame.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 2,
            attemptId: controller.attemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const secondResult = await secondLoadPromise;

        expect(secondResult.ok).toBe(true);

        expect(secondResult.state).toBe(GAME_STATES.READY);
        expect(secondResult.levelId).toBe(2);
    });

    it("cancels level loading while Phaser is initializing", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        // Wait until Phaser is created and loading is active.
        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
            expect(controller.getState().state).toBe(
                GAME_STATES.LOADING
            );
        });

        const game = Phaser.Game.instances[0];
        const destroySpy = vi.spyOn(game, "destroy");

        // Request destruction before Phaser initialization completes.
        const destroyPromise = controller.destroyLevel();

        expect(controller.loadCancellationRequested).toBe(true);

        // Complete Phaser initialization.
        game.events.emit("ready");

        const loadResult = await loadPromise;
        const destroyResult = await destroyPromise;

        // Loading must be cancelled without starting the scene.
        expect(loadResult.ok).toBe(false);
        expect(loadResult.code).toBe("LOAD_CANCELLED");

        expect(game.startedScenes).toHaveLength(0);

        // Phaser must be destroyed exactly once.
        expect(destroySpy).toHaveBeenCalledOnce();

        expect(destroyResult.ok).toBe(true);
        expect(destroyResult.state).toBe(GAME_STATES.DESTROYED);

        expect(controller.getState().state).toBe(
            GAME_STATES.DESTROYED
        );

        expect(controller.game).toBeNull();
        expect(controller.activeSceneKey).toBeNull();
    });

    it("cancels loading and cleans up an active scene before LEVEL_READY", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        // Complete Phaser initialization.
        game.events.emit("ready");

        // Wait until the scene has started.
        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        const scene = game.startedScenes[0].scene;
        const destroySpy = vi.spyOn(game, "destroy");
        const shutdownSpy = vi.spyOn(scene.events, "emit");

        expect(controller.getState().state).toBe(
            GAME_STATES.LOADING
        );

        // Cancel while the scene is active but not READY.
        const destroyPromise = controller.destroyLevel();

        const loadResult = await loadPromise;
        const destroyResult = await destroyPromise;

        expect(shutdownSpy).toHaveBeenCalledWith("shutdown");

        expect(loadResult.ok).toBe(false);
        expect(loadResult.code).toBe("LOAD_CANCELLED");

        // Scene cleanup must have completed.
        expect(destroySpy).toHaveBeenCalledOnce();

        expect(destroyResult.ok).toBe(true);
        expect(destroyResult.state).toBe(GAME_STATES.DESTROYED);

        expect(controller.getState().state).toBe(
            GAME_STATES.DESTROYED
        );

        expect(controller.game).toBeNull();
        expect(controller.activeSceneKey).toBeNull();
    });

    it("allows loading a new level after cancelling a previous attempt", async () => {
        createController();

        // Start the first attempt.
        const firstLoadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const firstGame = Phaser.Game.instances[0];

        // Cancel the first attempt.
        const destroyPromise = controller.destroyLevel();

        firstGame.events.emit("ready");

        const firstLoadResult = await firstLoadPromise;
        const destroyResult = await destroyPromise;

        expect(firstLoadResult.ok).toBe(false);
        expect(firstLoadResult.code).toBe("LOAD_CANCELLED");

        expect(destroyResult.ok).toBe(true);

        expect(controller.getState().state).toBe(
            GAME_STATES.DESTROYED
        );

        // Start a new attempt using the same controller.
        const secondLoadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(2);
        });

        const secondGame = Phaser.Game.instances[1];

        secondGame.events.emit("ready");

        await vi.waitFor(() => {
            expect(secondGame.startedScenes).toHaveLength(1);
        });

        const secondAttemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 1,
            attemptId: secondAttemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const secondLoadResult = await secondLoadPromise;

        expect(secondLoadResult.ok).toBe(true);
        expect(secondLoadResult.state).toBe(GAME_STATES.READY);
        expect(controller.game).toBe(secondGame);
    });

    it("emits LEVEL_LOAD_FAILED when scene startup throws", async () => {
        createController();

        const onLoadFailed = vi.fn();
        const onDestroyed = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_LOAD_FAILED,
            onLoadFailed
        );

        eventBus.on(
            GAME_EVENTS.LEVEL_DESTROYED,
            onDestroyed
        );

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];
        const attemptId = controller.attemptId;

        vi.spyOn(game.scene, "start")
            .mockImplementationOnce(() => {
                throw new Error("Scene startup failed");
            });

        game.events.emit("ready");

        const result = await loadPromise;

        expect(result.ok).toBe(false);
        expect(result.state).toBe(GAME_STATES.DESTROYED);

        expect(onLoadFailed).toHaveBeenCalledOnce();

        expect(onLoadFailed).toHaveBeenCalledWith({
            levelId: 1,
            attemptId,
            data: {
                code: "LEVEL_LOAD_FAILED",
                message: "Scene startup failed"
            }
        });

        expect(onDestroyed).toHaveBeenCalledOnce();

        expect(onLoadFailed.mock.invocationCallOrder[0])
            .toBeLessThan(
                onDestroyed.mock.invocationCallOrder[0]
            );
    });

    it("does not emit duplicate LEVEL_LOAD_FAILED events", async () => {
        createController();

        const onLoadFailed = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_LOAD_FAILED,
            onLoadFailed
        );

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances).toHaveLength(1);
        });

        const game = Phaser.Game.instances[0];

        game.events.emit("ready");

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(1);
        });

        eventBus.emit(GAME_EVENTS.LEVEL_LOAD_FAILED, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                code: "ASSET_LOAD_FAILED",
                message: "Failed to load assets"
            }
        });

        const result = await loadPromise;

        expect(result.ok).toBe(false);
        expect(result.state).toBe(GAME_STATES.DESTROYED);

        expect(onLoadFailed).toHaveBeenCalledOnce();
    });

    it("transitions to COMPLETED after level completion", async () => {
        await createRunningLevel();

        eventBus.emit(GAME_EVENTS.LEVEL_COMPLETED, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                result: {
                    metrics: {}
                }
            }
        });

        expect(controller.getState().state)
            .toBe(GAME_STATES.COMPLETED);
    });

    it("transitions to FAILED after level failure", async () => {
        await createRunningLevel();

        eventBus.emit(GAME_EVENTS.LEVEL_FAILED, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                reason: "UNKNOWN"
            }
        });

        expect(controller.getState().state)
            .toBe(GAME_STATES.FAILED);
    });

    it("loads the next level after the previous level completes", async () => {
        const game = await createRunningLevel();

        const firstAttemptId = controller.getState().attemptId;

        const destroyedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_DESTROYED,
            destroyedListener
        );

        // Complete level 1.
        eventBus.emit(GAME_EVENTS.LEVEL_COMPLETED, {
            levelId: 1,
            attemptId: firstAttemptId,
            data: {
                result: {
                    metrics: {}
                }
            }
        });

        // Wait until the completed scene is frozen.
        await vi.waitFor(() => {
            expect(game.scene.isPaused("TownScene")).toBe(true);
        });

        // Load level 2 using the same Phaser instance.
        const loadPromise = controller.loadLevel({
            levelId: 2,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(game.startedScenes).toHaveLength(2);
        });

        const secondAttemptId = controller.getState().attemptId;

        expect(secondAttemptId).not.toBe(firstAttemptId);

        // Simulate level 2 becoming ready.
        eventBus.emit(GAME_EVENTS.LEVEL_READY, {
            levelId: 2,
            attemptId: secondAttemptId,
            data: {
                status: GAME_STATES.READY
            }
        });

        const result = await loadPromise;

        expect(result.ok).toBe(true);
        expect(result.state).toBe(GAME_STATES.READY);
        expect(result.levelId).toBe(2);

        // Verify that the previous level was destroyed.
        expect(destroyedListener).toHaveBeenCalledOnce();

        expect(destroyedListener).toHaveBeenCalledWith(
            expect.objectContaining({
                levelId: 1,
                attemptId: firstAttemptId
            })
        );

        // Verify that Phaser was reused.
        expect(Phaser.Game.instances).toHaveLength(1);

        expect(game.scene.isActive("ShipRepairScene")).toBe(true);
        expect(game.scene.isPaused("TownScene")).toBe(false);
    });

    it("ignores outcome events from another attempt", async () => {
        await createRunningLevel();

        eventBus.emit(GAME_EVENTS.LEVEL_COMPLETED, {
            levelId: 1,
            attemptId: "old-attempt",
            data: {
                result: {
                    metrics: {}
                }
            }
        });

        eventBus.emit(GAME_EVENTS.LEVEL_FAILED, {
            levelId: 1,
            attemptId: "old-attempt",
            data: {
                reason: "UNKNOWN"
            }
        });

        expect(controller.getState().state)
            .toBe(GAME_STATES.RUNNING);
    });

    it("rejects restart after level completion", async () => {
        await createRunningLevel();

        eventBus.emit(GAME_EVENTS.LEVEL_COMPLETED, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {
                result: {
                    metrics: {}
                }
            }
        });

        expect(controller.getState().state)
            .toBe(GAME_STATES.COMPLETED);

        const result = await controller.restartLevel();

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_STATE");
        expect(result.state).toBe(GAME_STATES.COMPLETED);
    });

    it("preserves the first terminal outcome", async () => {
        await createRunningLevel();

        const attemptId = controller.attemptId;

        eventBus.emit(GAME_EVENTS.LEVEL_COMPLETED, {
            levelId: 1,
            attemptId,
            data: {
                result: {
                    metrics: {}
                }
            }
        });

        eventBus.emit(GAME_EVENTS.LEVEL_FAILED, {
            levelId: 1,
            attemptId,
            data: {
                reason: "UNKNOWN"
            }
        });

        expect(controller.getState().state)
            .toBe(GAME_STATES.COMPLETED);
    });

    it.each([
        [
            GAME_EVENTS.LEVEL_COMPLETED,
            GAME_STATES.COMPLETED
        ],
        [
            GAME_EVENTS.LEVEL_FAILED,
            GAME_STATES.FAILED
        ]
    ])(
        "preserves terminal state when %s arrives during pause",
        async (outcomeEvent, expectedState) => {
            const game = await createRunningLevel();

            const originalPause = game.scene.pause;

            // Delay the actual pause operation.
            const pauseSpy = vi
                .spyOn(game.scene, "pause")
                .mockImplementationOnce(() => { });

            const pausedListener = vi.fn();

            eventBus.on(
                GAME_EVENTS.GAME_PAUSED,
                pausedListener
            );

            const pausePromise = controller.pauseLevel();

            await vi.waitFor(() => {
                expect(pauseSpy).toHaveBeenCalledOnce();
            });

            // An outcome arrives while pause is pending.
            eventBus.emit(outcomeEvent, {
                levelId: 1,
                attemptId: controller.attemptId,
                data: {}
            });

            // Complete the delayed pause.
            originalPause("TownScene");

            const result = await pausePromise;

            expect(result.ok).toBe(false);
            expect(result.code).toBe("INVALID_STATE");
            expect(result.state).toBe(expectedState);

            expect(controller.getState().state)
                .toBe(expectedState);

            expect(pausedListener)
                .not.toHaveBeenCalled();
        }
    );

    it.each([
        [
            GAME_EVENTS.LEVEL_COMPLETED,
            GAME_STATES.COMPLETED
        ],
        [
            GAME_EVENTS.LEVEL_FAILED,
            GAME_STATES.FAILED
        ]
    ])(
        "preserves terminal outcome when %s arrives during resume",
        async (outcomeEvent, expectedState) => {
            const game = await createRunningLevel();

            await controller.pauseLevel();

            expect(controller.getState().state)
                .toBe(GAME_STATES.PAUSED);

            const originalResume = game.scene.resume;

            const resumeSpy = vi
                .spyOn(game.scene, "resume")
                .mockImplementationOnce(() => { });

            const resumedListener = vi.fn();

            eventBus.on(
                GAME_EVENTS.GAME_RESUMED,
                resumedListener
            );

            const resumePromise = controller.resumeLevel();

            await vi.waitFor(() => {
                expect(resumeSpy).toHaveBeenCalledOnce();
            });

            // Complete the actual scene resume.
            originalResume("TownScene");

            // An outcome arrives before the controller
            // finishes processing the resume command.
            eventBus.emit(outcomeEvent, {
                levelId: 1,
                attemptId: controller.attemptId,
                data: {}
            });

            const result = await resumePromise;

            expect(result.ok).toBe(false);
            expect(result.code).toBe("INVALID_STATE");
            expect(result.state).toBe(expectedState);

            expect(controller.getState().state)
                .toBe(expectedState);

            expect(resumedListener)
                .not.toHaveBeenCalled();
        }
    );

    it("ignores terminal outcomes while fully paused", async () => {
        await createRunningLevel();

        await controller.pauseLevel();

        eventBus.emit(GAME_EVENTS.LEVEL_COMPLETED, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {}
        });

        eventBus.emit(GAME_EVENTS.LEVEL_FAILED, {
            levelId: 1,
            attemptId: controller.attemptId,
            data: {}
        });

        expect(controller.getState().state)
            .toBe(GAME_STATES.PAUSED);
    });

    it.each([
        [
            GAME_EVENTS.LEVEL_COMPLETED,
            GAME_STATES.COMPLETED,
            { result: { metrics: {} } }
        ],
        [
            GAME_EVENTS.LEVEL_FAILED,
            GAME_STATES.FAILED,
            { reason: "UNKNOWN" }
        ]
    ])(
        "freezes gameplay after %s without changing the terminal state",
        async (outcomeEvent, expectedState, data) => {
            const game = await createRunningLevel();

            const pausedListener = vi.fn();

            eventBus.on(
                GAME_EVENTS.GAME_PAUSED,
                pausedListener
            );

            eventBus.emit(outcomeEvent, {
                levelId: 1,
                attemptId: controller.attemptId,
                data
            });

            await vi.waitFor(() => {
                expect(game.scene.isPaused("TownScene"))
                    .toBe(true);

                expect(game.scene.isActive("TownScene"))
                    .toBe(false);
            });

            expect(controller.getState().state)
                .toBe(expectedState);

            expect(pausedListener)
                .not.toHaveBeenCalled();

            const resumeResult =
                await controller.resumeLevel();

            expect(resumeResult.ok).toBe(false);
            expect(resumeResult.code).toBe("INVALID_STATE");

            expect(controller.getState().state)
                .toBe(expectedState);
        }
    );

    it("cancels pending level loading without waiting for Phaser READY", async () => {
        createController();

        const loadPromise = controller.loadLevel({
            levelId: 1,
            initialData: {}
        });

        await vi.waitFor(() => {
            expect(Phaser.Game.instances)
                .toHaveLength(1);

            expect(controller.getState().state)
                .toBe(GAME_STATES.LOADING);
        });

        const game = Phaser.Game.instances[0];

        let loadResult;

        const observedLoad = loadPromise.then(result => {
            loadResult = result;
        });

        const destroyPromise = controller.destroyLevel();

        try {
            // Loading cancellation must not depend on READY.
            await vi.waitFor(() => {
                expect(loadResult?.ok).toBe(false);

                expect(loadResult?.code)
                    .toBe("LOAD_CANCELLED");
            }, {
                timeout: 500
            });

            expect(game.startedScenes)
                .toHaveLength(0);

        } finally {
            // Allow the test to finish cleanup even
            // when the regression assertion fails.
            game.events.emit("ready");

            await Promise.all([
                observedLoad,
                destroyPromise
            ]);
        }
    });

    it("rejects zero ship integrity for level 3", async () => {
        const boundaryController = new GameController({
            parent,
            scenes: {}
        });

        const result = await boundaryController.loadLevel({
            levelId: 3,
            initialData: {
                shipState: {
                    shipIntegrity: 0
                }
            }
        });

        expect(result.ok).toBe(false);
        expect(result.code).toBe("INVALID_SHIP_STATE");
    });
});
