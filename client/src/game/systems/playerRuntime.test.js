
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    createPlayer: vi.fn(),
    createPlayerAnimations: vi.fn(),
    createInputSystem: vi.fn(),
    createMovementSystem: vi.fn(),
    createCollisionSystem: vi.fn(),
    createDepthSystem: vi.fn()
}));

// Mock Phaser to avoid browser dependencies in Node.
vi.mock("phaser", () => ({
    default: {
        Scenes: {
            Events: {
                PAUSE: "pause",
                RESUME: "resume"
            }
        }
    }
}));

vi.mock("../entities/Player.js", () => ({
    createPlayer: mocks.createPlayer
}));

vi.mock("./playerAnimations.js", () => ({
    createPlayerAnimations: mocks.createPlayerAnimations
}));

vi.mock("./inputSystem.js", () => ({
    createInputSystem: mocks.createInputSystem
}));

vi.mock("./movementSystem.js", () => ({
    createMovementSystem: mocks.createMovementSystem
}));

vi.mock("./collisionSystem.js", () => ({
    createCollisionSystem: mocks.createCollisionSystem
}));

vi.mock("./depthSystem.js", () => ({
    createDepthSystem: mocks.createDepthSystem
}));

import { createPlayerRuntime } from "./playerRuntime.js";

describe("PlayerRuntime", () => {
    let player;
    let inputSystem;
    let movementSystem;
    let collisionSystem;
    let depthSystem;
    let scene;

    const movementConfig = {
        walkSpeed: 180,
        runSpeed: 300,
        allowRunning: true
    };

    beforeEach(() => {
        vi.clearAllMocks();

        player = {
            destroy: vi.fn()
        };

        inputSystem = {
            start: vi.fn(),
            pause: vi.fn(),
            resume: vi.fn(),
            destroy: vi.fn()
        };

        movementSystem = {
            start: vi.fn(),
            pause: vi.fn(),
            resume: vi.fn(),
            update: vi.fn(),
            destroy: vi.fn()
        };

        collisionSystem = {
            registerObstacle: vi.fn(),
            unregisterObstacle: vi.fn(),
            registerOverlap: vi.fn(),
            unregisterOverlap: vi.fn(),
            spawnPlayer: vi.fn(),
            destroy: vi.fn()
        };

        depthSystem = {
            registerDynamic: vi.fn(),
            update: vi.fn(),
            destroy: vi.fn()
        };

        scene = {
            events: {
                on: vi.fn(),
                off: vi.fn()
            }
        };

        mocks.createPlayer.mockReturnValue(player);
        mocks.createInputSystem.mockReturnValue(inputSystem);
        mocks.createMovementSystem.mockReturnValue(movementSystem);
        mocks.createCollisionSystem.mockReturnValue(collisionSystem);
        mocks.createDepthSystem.mockReturnValue(depthSystem);
    });

    function createRuntime() {
        return createPlayerRuntime({
            scene,
            x: 100,
            y: 200,
            scale: 0.5,
            movementConfig
        });
    }

    // Creation

    it("creates the player and all its systems", () => {
        const runtime = createRuntime();

        expect(mocks.createPlayerAnimations)
            .toHaveBeenCalledWith(scene);

        expect(mocks.createPlayer)
            .toHaveBeenCalledWith(scene, 100, 200, 0.5);

        expect(mocks.createInputSystem)
            .toHaveBeenCalledWith({ scene });

        expect(mocks.createMovementSystem)
            .toHaveBeenCalledWith({
                ...movementConfig,
                player,
                inputSystem
            });

        expect(mocks.createCollisionSystem)
            .toHaveBeenCalledWith({ scene, player });

        expect(mocks.createDepthSystem)
            .toHaveBeenCalled();

        expect(depthSystem.registerDynamic)
            .toHaveBeenCalledWith(player);

        expect(runtime.player).toBe(player);
    });

    it("requires a scene and movement configuration", () => {
        expect(() => createPlayerRuntime({
            scene: null,
            movementConfig
        })).toThrow(TypeError);

        expect(() => createPlayerRuntime({
            scene,
            movementConfig: null
        })).toThrow(TypeError);
    });

    // Collision API

    it("forwards collision operations to CollisionSystem", () => {
        const runtime = createRuntime();

        runtime.registerObstacle("obstacle");
        runtime.unregisterObstacle("obstacleHandle");

        runtime.registerOverlap("target", "callback");
        runtime.unregisterOverlap("overlapHandle");

        runtime.spawnPlayer(300, 400);

        expect(collisionSystem.registerObstacle)
            .toHaveBeenCalledWith("obstacle");

        expect(collisionSystem.unregisterObstacle)
            .toHaveBeenCalledWith("obstacleHandle");

        expect(collisionSystem.registerOverlap)
            .toHaveBeenCalledWith("target", "callback");

        expect(collisionSystem.unregisterOverlap)
            .toHaveBeenCalledWith("overlapHandle");

        expect(collisionSystem.spawnPlayer)
            .toHaveBeenCalledWith(300, 400);
    });

    // Start

    it("starts input and movement only once", () => {
        const runtime = createRuntime();

        expect(runtime.start()).toBe(true);
        expect(runtime.start()).toBe(false);

        expect(inputSystem.start).toHaveBeenCalledTimes(1);
        expect(movementSystem.start).toHaveBeenCalledTimes(1);
    });

    // Pause and Resume

    it("pauses only after the runtime has started", () => {
        const runtime = createRuntime();

        expect(runtime.pause()).toBe(false);

        runtime.start();

        expect(runtime.pause()).toBe(true);
        expect(runtime.pause()).toBe(false);

        expect(inputSystem.pause).toHaveBeenCalledTimes(1);
        expect(movementSystem.pause).toHaveBeenCalledTimes(1);
    });

    it("resumes only after the runtime has been paused", () => {
        const runtime = createRuntime();

        expect(runtime.resume()).toBe(false);

        runtime.start();
        runtime.pause();

        expect(runtime.resume()).toBe(true);
        expect(runtime.resume()).toBe(false);

        expect(inputSystem.resume).toHaveBeenCalledTimes(1);
        expect(movementSystem.resume).toHaveBeenCalledTimes(1);
    });

    // Update

    it("updates movement and depth while running", () => {
        const runtime = createRuntime();

        expect(runtime.update(16)).toBe(false);

        runtime.start();

        expect(runtime.update(16)).toBe(true);

        expect(movementSystem.update)
            .toHaveBeenCalledWith(16);

        expect(depthSystem.update)
            .toHaveBeenCalledTimes(1);
    });

    it("does not update while paused", () => {
        const runtime = createRuntime();

        runtime.start();
        runtime.pause();

        expect(runtime.update(16)).toBe(false);

        expect(movementSystem.update)
            .not.toHaveBeenCalled();

        expect(depthSystem.update)
            .not.toHaveBeenCalled();
    });

    // Phaser lifecycle integration

    it("pauses and resumes through Phaser scene events", () => {
        const runtime = createRuntime();

        runtime.start();

        const pauseHandler = scene.events.on.mock.calls
            .find(([event]) => event === "pause")[1];

        const resumeHandler = scene.events.on.mock.calls
            .find(([event]) => event === "resume")[1];

        expect(pauseHandler).toBeTypeOf("function");
        expect(resumeHandler).toBeTypeOf("function");

        pauseHandler();

        expect(inputSystem.pause).toHaveBeenCalledTimes(1);
        expect(movementSystem.pause).toHaveBeenCalledTimes(1);

        resumeHandler();

        expect(inputSystem.resume).toHaveBeenCalledTimes(1);
        expect(movementSystem.resume).toHaveBeenCalledTimes(1);
    });

    // Destroy

    it("destroys all systems and the player", () => {
        const runtime = createRuntime();

        runtime.start();

        const pauseHandler = scene.events.on.mock.calls
            .find(([event]) => event === "pause")[1];

        const resumeHandler = scene.events.on.mock.calls
            .find(([event]) => event === "resume")[1];

        expect(runtime.destroy()).toBe(true);

        expect(scene.events.off)
            .toHaveBeenCalledWith("pause", pauseHandler);

        expect(scene.events.off)
            .toHaveBeenCalledWith("resume", resumeHandler);

        expect(inputSystem.pause).toHaveBeenCalledTimes(1);
        expect(movementSystem.destroy).toHaveBeenCalledTimes(1);
        expect(inputSystem.destroy).toHaveBeenCalledTimes(1);
        expect(collisionSystem.destroy).toHaveBeenCalledTimes(1);
        expect(depthSystem.destroy).toHaveBeenCalledTimes(1);
        expect(player.destroy).toHaveBeenCalledTimes(1);
    });

    it("does not destroy resources more than once", () => {
        const runtime = createRuntime();

        expect(runtime.destroy()).toBe(true);
        expect(runtime.destroy()).toBe(false);

        expect(player.destroy).toHaveBeenCalledTimes(1);
        expect(inputSystem.destroy).toHaveBeenCalledTimes(1);
        expect(collisionSystem.destroy).toHaveBeenCalledTimes(1);
        expect(depthSystem.destroy).toHaveBeenCalledTimes(1);
    });

    it("does not allow operations after destruction", () => {
        const runtime = createRuntime();

        runtime.destroy();

        expect(runtime.start()).toBe(false);
        expect(runtime.pause()).toBe(false);
        expect(runtime.resume()).toBe(false);
        expect(runtime.update(16)).toBe(false);
        expect(runtime.destroy()).toBe(false);
    });
});
