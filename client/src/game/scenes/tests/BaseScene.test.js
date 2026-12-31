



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

            listeners.push({
                callback,
                context,
                once
            });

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
        constructor() {
            this.events = new MockEventEmitter();
        }
    }

    return {
        default: {
            Scene: MockScene,

            Scenes: {
                Events: {
                    SHUTDOWN: "shutdown",
                    DESTROY: "destroy"
                }
            },

            Events: {
                EventEmitter: MockEventEmitter
            }
        }
    };
});



import { afterEach, describe, expect, it, vi } from "vitest";
import Phaser from "phaser";

import { BaseScene } from "../BaseScene.js";
import { GAME_EVENTS } from "../../config/gameEvents.js";
import { GAME_STATES } from "../../config/gameStates.js";
import { eventBus } from "../../utils/eventBus.js";

class TestScene extends BaseScene {
    constructor() {
        super("TestScene");
        this.startHook = vi.fn();
    }

    onLevelStart() {
        this.startHook();
    }
}

describe("BaseScene lifecycle", () => {
    let scene;

    afterEach(() => {
        if (scene) {
            scene.cleanupAttempt();
            scene = null;
        }

        eventBus.removeAllListeners();
    });

    function initializeScene() {
        scene = new TestScene();

        scene.init({
            levelId: 1,
            attemptId: "attempt-test-001",
            initialData: {}
        });
    }

    it("initializes a new attempt with its data", () => {
        initializeScene();

        expect(scene.levelId).toBe(1);
        expect(scene.attemptId).toBe("attempt-test-001");
        expect(scene.initialData).toEqual({});
        expect(scene.isReadyEmitted).toBe(false);
        expect(scene.isLevelStarted).toBe(false);
    });

    it("does not start before READY", () => {
        initializeScene();

        expect(scene.startLevel()).toBe(false);
        expect(scene.startHook).not.toHaveBeenCalled();
    });

    it("emits LEVEL_READY only once", () => {
        initializeScene();

        const listener = vi.fn();
        eventBus.on(GAME_EVENTS.LEVEL_READY, listener);

        expect(scene.markReady()).toBe(true);
        expect(scene.markReady()).toBe(false);

        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledWith({
            levelId: 1,
            attemptId: "attempt-test-001",
            data: {
                status: GAME_STATES.READY
            }
        });
    });

    it("starts the level only once after READY", () => {
        initializeScene();
        scene.markReady();

        const listener = vi.fn();
        eventBus.on(GAME_EVENTS.LEVEL_STARTED, listener);

        expect(scene.startLevel()).toBe(true);
        expect(scene.startLevel()).toBe(false);

        expect(scene.startHook).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledWith({
            levelId: 1,
            attemptId: "attempt-test-001",
            data: {
                status: GAME_STATES.RUNNING
            }
        });
    });

    it("cleans up registered resources on shutdown", () => {
        initializeScene();

        const cleanup = vi.fn();
        scene.registerCleanup(cleanup);

        scene.events.emit(Phaser.Scenes.Events.SHUTDOWN);

        expect(cleanup).toHaveBeenCalledTimes(1);
        expect(scene.levelId).toBeNull();
        expect(scene.attemptId).toBeNull();
        expect(scene.initialData).toBeNull();
        expect(scene.isLevelStarted).toBe(false);
    });

    it("continues cleanup when a cleanup callback throws", () => {
        initializeScene();

        const firstCleanup = vi.fn();
        const secondCleanup = vi.fn(() => {
            throw new Error("Cleanup failed");
        });

        scene.registerCleanup(firstCleanup);
        scene.registerCleanup(secondCleanup);

        const errors = scene.cleanupAttempt();

        expect(firstCleanup).toHaveBeenCalledTimes(1);
        expect(secondCleanup).toHaveBeenCalledTimes(1);
        expect(errors).toHaveLength(1);
        expect(scene.cleanupErrors).toHaveLength(1);
        expect(scene.levelId).toBeNull();
    });

    it("creates an independent deep copy of initialData", () => {
        const initialData = {
            shipState: {
                shipIntegrity: 85
            }
        };

        scene = new TestScene();

        scene.init({
            levelId: 3,
            attemptId: "attempt-test-003",
            initialData
        });

        expect(scene.initialData).toEqual(initialData);
        expect(scene.initialData).not.toBe(initialData);
        expect(scene.initialData.shipState).not.toBe(
            initialData.shipState
        );

        initialData.shipState.shipIntegrity = 20;

        expect(scene.initialData.shipState.shipIntegrity).toBe(85);
    });

    it("rejects unknown game events", () => {
        initializeScene();

        expect(() => {
            scene.emitGameEvent("UNKNOWN_EVENT", {});
        }).toThrow("Unknown game event: UNKNOWN_EVENT");
    });

    it("rejects invalid event data", () => {
        initializeScene();

        expect(() => {
            scene.emitGameEvent(
                GAME_EVENTS.METRIC_CHANGED,
                null
            );
        }).toThrow(TypeError);

        expect(() => {
            scene.emitGameEvent(
                GAME_EVENTS.METRIC_CHANGED,
                []
            );
        }).toThrow(TypeError);
    });

    it("does not emit events after cleanup", () => {
        initializeScene();

        const listener = vi.fn();

        eventBus.on(GAME_EVENTS.METRIC_CHANGED, listener);

        scene.cleanupAttempt();

        scene.emitGameEvent(
            GAME_EVENTS.METRIC_CHANGED,
            {
                metricId: "stones",
                value: 5
            }
        );

        expect(listener).not.toHaveBeenCalled();

        eventBus.off(GAME_EVENTS.METRIC_CHANGED, listener);
    });

    it("does not execute cleanup callbacks more than once", () => {
        initializeScene();

        const cleanup = vi.fn();

        scene.registerCleanup(cleanup);

        scene.cleanupAttempt();
        scene.cleanupAttempt();

        expect(cleanup).toHaveBeenCalledOnce();
    });

    it("executes cleanup callbacks in reverse registration order", () => {
        initializeScene();

        const executionOrder = [];

        scene.registerCleanup(() => {
            executionOrder.push(1);
        });

        scene.registerCleanup(() => {
            executionOrder.push(2);
        });

        scene.registerCleanup(() => {
            executionOrder.push(3);
        });

        scene.cleanupAttempt();

        expect(executionOrder).toEqual([3, 2, 1]);
    });

    it("rejects invalid cleanup callbacks", () => {
        initializeScene();

        expect(() => {
            scene.registerCleanup(null);
        }).toThrow(
            "Cleanup callback must be a function"
        );
    });

    it("does not emit LEVEL_STARTED if onLevelStart throws", () => {
        initializeScene();

        scene.markReady();

        scene.onLevelStart = vi.fn(() => {
            throw new Error("Start failed");
        });

        const listener = vi.fn();

        eventBus.on(GAME_EVENTS.LEVEL_STARTED, listener);

        expect(() => scene.startLevel()).toThrow("Start failed");

        expect(scene.isLevelStarted).toBe(false);
        expect(listener).not.toHaveBeenCalled();

        eventBus.off(GAME_EVENTS.LEVEL_STARTED, listener);
    });
    it("emits LEVEL_COMPLETED only once per attempt", () => {
        initializeScene();
        scene.markReady();
        scene.startLevel();

        const listener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_COMPLETED,
            listener
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {}
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {}
        );

        expect(listener).toHaveBeenCalledOnce();
    });
    it("does not emit completion after level failure", () => {
        initializeScene();
        scene.markReady();
        scene.startLevel();

        const failedListener = vi.fn();
        const completedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_FAILED,
            failedListener
        );

        eventBus.on(
            GAME_EVENTS.LEVEL_COMPLETED,
            completedListener
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_FAILED,
            {}
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_FAILED,
            {}
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {}
        );

        expect(failedListener).toHaveBeenCalledOnce();

        expect(completedListener)
            .not.toHaveBeenCalled();
    });
    it("allows a new outcome after restarting an attempt", () => {
        initializeScene();
        scene.markReady();
        scene.startLevel();

        const listener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_COMPLETED,
            listener
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {}
        );

        scene.cleanupAttempt();

        scene.init({
            levelId: 1,
            attemptId: "attempt-test-002",
            initialData: {}
        });

        scene.markReady();
        scene.startLevel();

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {}
        );

        expect(listener).toHaveBeenCalledTimes(2);

        expect(listener.mock.calls[1][0].attemptId)
            .toBe("attempt-test-002");
    });

    it("does not emit terminal outcomes before gameplay starts", () => {
        initializeScene();
        scene.markReady();

        const completedListener = vi.fn();
        const failedListener = vi.fn();

        eventBus.on(
            GAME_EVENTS.LEVEL_COMPLETED,
            completedListener
        );

        eventBus.on(
            GAME_EVENTS.LEVEL_FAILED,
            failedListener
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {}
        );

        scene.emitGameEvent(
            GAME_EVENTS.LEVEL_FAILED,
            {}
        );

        expect(completedListener)
            .not.toHaveBeenCalled();

        expect(failedListener)
            .not.toHaveBeenCalled();
    });
    it("preserves cleanup errors across repeated cleanup", () => {
        initializeScene();

        const cleanup = vi.fn(() => {
            throw new Error("Cleanup failed");
        });

        scene.registerCleanup(cleanup);

        scene.cleanupAttempt();
        scene.cleanupAttempt();

        expect(cleanup).toHaveBeenCalledOnce();
        expect(scene.cleanupErrors).toHaveLength(1);
    });
});
