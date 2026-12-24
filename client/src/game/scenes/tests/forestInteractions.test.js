import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { EventEmitter } from "node:events";

import { createForestInteractions } from "../forestInteractions.js";
import { GAME_EVENTS } from "../../config/gameEvents.js";
import { CAVE_EVENTS } from "../../config/caveEvents.js";
import { eventBus } from "../../utils/eventBus.js";
import map from "../../config/forestMap.json";

vi.mock("../../utils/eventBus.js", () => ({
    eventBus: {
        emit: vi.fn()
    }
}));

const ITEMS = ["torch", "hammer", "compass", "flag"];

const SOLUTION = [
    ["pillar-seed", "torch"],
    ["pillar-sprout", "hammer"],
    ["pillar-sapling", "compass"],
    ["pillar-tree", "flag"]
];

function createSprite(
    x = 0,
    y = 0,
    key = "",
    width = 64,
    height = 64
) {
    return {
        x,
        y,
        width,
        height,
        active: true,
        visible: true,
        texture: { key },
        text: "",

        setOrigin() {
            return this;
        },

        setDepth() {
            return this;
        },

        setScale() {
            return this;
        },

        setPosition(x, y) {
            this.x = x;
            this.y = y;
            return this;
        },

        setVisible(visible) {
            this.visible = visible;
            return this;
        },

        setText(text) {
            this.text = text;
            return this;
        },

        destroy() {
            this.active = false;
            this.visible = false;
        }
    };
}

function createTestEnvironment(attemptId = "attempt-1") {
    const cleanupCallbacks = [];
    const animations = [];

    const notice = createSprite();

    const player = {
        active: true,
        x: -1000,
        y: -1000,
        body: {
            enable: true,
            center: { x: -1000, y: -1000 }
        }
    };

    let interactHandler = null;

    const playerRuntime = {
        player,

        pause: vi.fn(),

        onInteractPressed(callback) {
            interactHandler = callback;

            return () => {
                interactHandler = null;
            };
        }
    };

    const scene = {
        levelId: 5,
        attemptId,

        events: new EventEmitter(),

        add: {
            text: () => notice,

            rectangle: (x, y, width, height) =>
                createSprite(x, y, "", width, height),

            image: (x, y, key) =>
                createSprite(x, y, key)
        },

        physics: {
            add: {
                existing(target) {
                    target.body = {
                        enable: true,
                        center: {
                            x: target.x,
                            y: target.y
                        }
                    };
                }
            },

            world: {
                overlap(first, second) {
                    return (
                        first.x === second.x &&
                        first.y === second.y
                    );
                }
            }
        },

        time: {
            delayedCall(duration, callback) {
                const timer = setTimeout(callback, duration);

                return {
                    remove() {
                        clearTimeout(timer);
                    }
                };
            }
        },

        tweens: {
            add(config) {
                animations.push(config);
            }
        },

        emitGameEvent: vi.fn(),

        registerCleanup(callback) {
            cleanupCallbacks.push(callback);
        }
    };

    const decorSprites = map.decor.map(
        ([key, x, y, width, height]) =>
            createSprite(x, y, key, width, height)
    );

    const game = createForestInteractions(
        scene,
        map,
        playerRuntime,
        decorSprites
    );

    game.start();

    function pressAtPosition(x, y) {
        player.x = x;
        player.y = y;
        player.body.center = { x, y };

        game.update(16);
        interactHandler?.();

        vi.advanceTimersByTime(0);
    }

    function pressAt(id) {
        const { x, y } = map.anchors[id];

        pressAtPosition(
            x,
            y + (id.startsWith("pillar-") ? 15 : 0)
        );
    }

    function inventory() {
        return eventBus.emit.mock.calls
            .filter(([event, payload]) =>
                event === CAVE_EVENTS.INVENTORY_CHANGED &&
                payload.attemptId === attemptId
            )
            .at(-1)[1].data;
    }

    function completions() {
        return scene.emitGameEvent.mock.calls.filter(
            ([event]) => event === GAME_EVENTS.LEVEL_COMPLETED
        );
    }

    function finishGateAnimation() {
        for (const animation of animations.splice(0)) {
            animation.targets.x = animation.x;
            animation.onComplete?.();
        }
    }

    function cleanup() {
        while (cleanupCallbacks.length > 0) {
            cleanupCallbacks.pop()();
        }
    }

    return {
        game,
        scene,
        playerRuntime,
        decorSprites,
        notice,
        animations,
        pressAt,
        pressAtPosition,
        inventory,
        completions,
        finishGateAnimation,
        cleanup
    };
}

function collectAll(env) {
    ITEMS.forEach(item => env.pressAt(item));
}

function place(env, pillar, item) {
    expect(env.game.selectItem(item)).toBe(true);
    env.pressAt(pillar);
}

describe("Level 5 - Forest Interactions", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.useRealTimers();
    });

    it("starts with an empty inventory", () => {
        const env = createTestEnvironment();

        expect(env.inventory()).toEqual({
            items: [],
            selectedItem: null,
            placedItems: []
        });

        expect(env.game.hasAllItems()).toBe(false);
        expect(env.game.hasCorrectPlacement()).toBe(false);
    });

    it("collects every required item only once", () => {
        const env = createTestEnvironment();

        env.pressAt("torch");
        env.pressAt("torch");

        expect(env.game.getCollectedItems()).toEqual([
            "torch"
        ]);

        expect(env.game.hasAllItems()).toBe(false);

        collectAll(env);

        expect(env.game.getCollectedItems()).toHaveLength(4);
        expect(env.game.hasAllItems()).toBe(true);
        expect(env.completions()).toHaveLength(0);
    });

    it("allows selecting and deselecting collected items only", () => {
        const env = createTestEnvironment();

        expect(env.game.selectItem("hammer")).toBe(false);

        env.pressAt("hammer");

        expect(env.game.selectItem("hammer")).toBe(true);
        expect(env.game.getSelectedItem()).toBe("hammer");

        expect(env.game.selectItem("hammer")).toBe(true);
        expect(env.game.getSelectedItem()).toBeNull();
    });

    it("collects another item while an item is selected", () => {
        const env = createTestEnvironment();

        env.pressAt("torch");
        env.game.selectItem("torch");

        env.pressAt("hammer");

        expect(env.game.getCollectedItems()).toEqual([
            "torch",
            "hammer"
        ]);

        expect(env.game.getSelectedItem()).toBe("torch");
        expect(env.inventory().placedItems).toEqual([]);
    });

    it("does not place an item away from a pillar", () => {
        const env = createTestEnvironment();

        env.pressAt("torch");
        env.game.selectItem("torch");

        env.pressAtPosition(-1000, -1000);

        expect(env.game.getSelectedItem()).toBe("torch");
        expect(env.inventory().placedItems).toEqual([]);
        expect(env.animations).toHaveLength(0);
    });

    it("allows placing and returning an item", () => {
        const env = createTestEnvironment();

        env.pressAt("torch");

        place(env, "pillar-seed", "torch");

        expect(env.inventory().placedItems).toEqual([
            "torch"
        ]);

        expect(env.game.getSelectedItem()).toBeNull();

        expect(env.game.selectItem("torch")).toBe(false);

        env.pressAt("pillar-seed");

        expect(env.inventory().placedItems).toEqual([]);
        expect(env.game.selectItem("torch")).toBe(true);
        expect(env.completions()).toHaveLength(0);
    });

    it("allows repeated inspection without collecting props", () => {
        const env = createTestEnvironment();

        env.pressAt("well");

        expect(env.notice.visible).toBe(true);
        expect(env.game.getCollectedItems()).toEqual([]);

        vi.advanceTimersByTime(4500);

        expect(env.notice.visible).toBe(false);

        env.pressAt("well");

        expect(env.notice.visible).toBe(true);
        expect(env.game.getCollectedItems()).toEqual([]);
    });

    it("keeps the gate locked when the solution is incorrect", () => {
        const env = createTestEnvironment();

        collectAll(env);

        place(env, "pillar-seed", "hammer");
        place(env, "pillar-sprout", "torch");
        place(env, "pillar-sapling", "compass");
        place(env, "pillar-tree", "flag");

        expect(env.game.hasCorrectPlacement()).toBe(false);

        expect(env.notice.visible).toBe(true);
        expect(env.notice.text).toContain("out of order");

        expect(env.animations).toHaveLength(0);
        expect(env.completions()).toHaveLength(0);

        vi.advanceTimersByTime(4500);

        expect(env.notice.visible).toBe(false);
    });

    it("allows correcting an incorrect solution", () => {
        const env = createTestEnvironment();

        collectAll(env);

        place(env, "pillar-seed", "hammer");
        place(env, "pillar-sprout", "torch");
        place(env, "pillar-sapling", "compass");
        place(env, "pillar-tree", "flag");

        env.pressAt("pillar-seed");
        env.pressAt("pillar-sprout");

        place(env, "pillar-seed", "torch");
        place(env, "pillar-sprout", "hammer");

        expect(env.game.hasCorrectPlacement()).toBe(true);
        expect(env.animations).toHaveLength(2);
    });

    it("triggers victory exactly once after opening the gate", () => {
        const env = createTestEnvironment();

        collectAll(env);

        for (const [pillar, item] of SOLUTION) {
            place(env, pillar, item);
        }

        expect(env.game.hasCorrectPlacement()).toBe(true);

        expect(env.playerRuntime.pause).toHaveBeenCalledTimes(1);
        expect(env.animations).toHaveLength(2);

        expect(env.completions()).toHaveLength(0);

        env.finishGateAnimation();

        expect(env.completions()).toHaveLength(1);

        expect(
            env.completions()[0][1].result.metrics
        ).toMatchObject({
            puzzlesSolved: 4,
            puzzleProgress: 100
        });

        env.pressAt("pillar-seed");
        env.pressAt("pillar-tree");

        expect(env.animations).toHaveLength(0);
        expect(env.completions()).toHaveLength(1);
    });

    it("prevents interactions while paused and resumes correctly", () => {
        const env = createTestEnvironment();

        env.scene.events.emit("pause");
        env.pressAt("torch");

        expect(env.game.getCollectedItems()).toEqual([]);
        expect(env.completions()).toHaveLength(0);

        env.scene.events.emit("resume");
        env.pressAt("torch");

        expect(env.game.getCollectedItems()).toEqual([
            "torch"
        ]);
    });

    it("cleans up resources and resets state for a new attempt", () => {
        const env = createTestEnvironment();

        collectAll(env);
        place(env, "pillar-seed", "torch");

        env.cleanup();

        expect(env.scene.events.listenerCount("pause")).toBe(0);
        expect(env.scene.events.listenerCount("resume")).toBe(0);
        expect(vi.getTimerCount()).toBe(0);

        const restarted = createTestEnvironment("attempt-2");

        expect(restarted.inventory()).toEqual({
            items: [],
            selectedItem: null,
            placedItems: []
        });

        expect(restarted.game.hasAllItems()).toBe(false);
        expect(restarted.game.hasCorrectPlacement()).toBe(false);
        expect(restarted.animations).toHaveLength(0);
        expect(restarted.completions()).toHaveLength(0);

        restarted.pressAt("torch");

        expect(restarted.game.getCollectedItems()).toEqual([
            "torch"
        ]);
    });
});