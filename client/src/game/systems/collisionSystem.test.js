
import { describe, it, expect, vi } from "vitest";
import { createCollisionSystem } from "./collisionSystem.js";

function createHarness() {
    const player = {
        body: {
            reset: vi.fn()
        }
    };

    const colliderHandles = [];
    const overlapHandles = [];

    const scene = {
        physics: {
            add: {
                collider: vi.fn(() => {
                    const handle = {
                        destroy: vi.fn()
                    };

                    colliderHandles.push(handle);
                    return handle;
                }),

                overlap: vi.fn(() => {
                    const handle = {
                        destroy: vi.fn()
                    };

                    overlapHandles.push(handle);
                    return handle;
                })
            }
        }
    };

    const system = createCollisionSystem({
        scene,
        player
    });

    return {
        system,
        player,
        scene,
        colliderHandles,
        overlapHandles
    };
}

describe("CollisionSystem", () => {

    it("registers an obstacle collider", () => {
        const { system, player, scene, colliderHandles } =
            createHarness();

        const obstacle = {};

        const handle = system.registerObstacle(obstacle);

        expect(scene.physics.add.collider).toHaveBeenCalledWith(
            player,
            obstacle
        );

        expect(handle).toBe(colliderHandles[0]);
    });

    it("unregisters an obstacle collider", () => {
        const { system, colliderHandles } = createHarness();

        const handle = system.registerObstacle({});

        system.unregisterObstacle(handle);

        expect(colliderHandles[0].destroy).toHaveBeenCalledOnce();
    });

    it("does not destroy an obstacle handle more than once", () => {
        const { system, colliderHandles } = createHarness();

        const handle = system.registerObstacle({});

        system.unregisterObstacle(handle);
        system.unregisterObstacle(handle);

        expect(colliderHandles[0].destroy).toHaveBeenCalledOnce();
    });

    it("registers an overlap with its callback", () => {
        const { system, player, scene, overlapHandles } =
            createHarness();

        const target = {};
        const callback = vi.fn();

        const handle = system.registerOverlap(target, callback);

        expect(scene.physics.add.overlap).toHaveBeenCalledWith(
            player,
            target,
            callback
        );

        expect(handle).toBe(overlapHandles[0]);
    });

    it("unregisters an overlap", () => {
        const { system, overlapHandles } = createHarness();

        const handle = system.registerOverlap({}, vi.fn());

        system.unregisterOverlap(handle);

        expect(overlapHandles[0].destroy).toHaveBeenCalledOnce();
    });

    it("does not destroy an unknown handle", () => {
        const { system } = createHarness();

        const unknownHandle = {
            destroy: vi.fn()
        };

        system.unregisterObstacle(unknownHandle);
        system.unregisterOverlap(unknownHandle);

        expect(unknownHandle.destroy).not.toHaveBeenCalled();
    });

    it("resets the player's physics body to the requested position", () => {
        const { system, player } = createHarness();

        system.spawnPlayer(250, 350);

        expect(player.body.reset).toHaveBeenCalledWith(
            250,
            350
        );
    });

    it("destroys all registered obstacles and overlaps", () => {
        const {
            system,
            colliderHandles,
            overlapHandles
        } = createHarness();

        system.registerObstacle({});
        system.registerObstacle({});

        system.registerOverlap({}, vi.fn());
        system.registerOverlap({}, vi.fn());

        system.destroy();

        for (const handle of colliderHandles) {
            expect(handle.destroy).toHaveBeenCalledOnce();
        }

        for (const handle of overlapHandles) {
            expect(handle.destroy).toHaveBeenCalledOnce();
        }
    });

    it("does not destroy already unregistered handles during cleanup", () => {
        const { system, colliderHandles } = createHarness();

        const first = system.registerObstacle({});
        system.registerObstacle({});

        system.unregisterObstacle(first);
        system.destroy();

        expect(colliderHandles[0].destroy).toHaveBeenCalledOnce();
        expect(colliderHandles[1].destroy).toHaveBeenCalledOnce();
    });

});
