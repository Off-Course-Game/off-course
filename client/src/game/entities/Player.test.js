
import { describe, it, expect, vi } from "vitest";
import { createPlayer } from "./Player.js";

function createHarness({
    x = 400,
    y = 300,
    scale = 1,
    pivotX = 0.5,
    pivotY = 0.8359,
    direction = "S"
} = {}) {
    const listeners = {};

    const player = {
        width: 256 * scale,
        height: 256 * scale,

        frame: {
            name: `idle_${direction}_00`,
            pivotX,
            pivotY
        },

        body: {
            setSize: vi.fn(),
            setOffset: vi.fn()
        },

        setScale: vi.fn((value) => {
            player.width = 256 * value;
            player.height = 256 * value;
        }),

        setOrigin: vi.fn(),
        setCollideWorldBounds: vi.fn(),

        on: vi.fn((event, callback) => {
            listeners[event] = callback;
        }),

        emit(event) {
            listeners[event]?.();
        }
    };

    const scene = {
        physics: {
            add: {
                sprite: vi.fn(() => player)
            }
        }
    };

    const result = createPlayer(scene, x, y, scale);

    return {
        player,
        scene,
        result
    };
}

describe("Player", () => {

    it("creates the player using the idle texture", () => {
        const { scene, player } = createHarness();

        expect(scene.physics.add.sprite).toHaveBeenCalledWith(
            400,
            300,
            "player-idle",
            "idle_S_00"
        );

        expect(player.setScale).toHaveBeenCalledWith(1);
    });

    it("creates the player with the requested scale", () => {
        const { player } = createHarness({
            scale: 0.5
        });

        expect(player.setScale).toHaveBeenCalledWith(0.5);
    });

    it("configures the physics body dimensions", () => {
        const { player } = createHarness();

        expect(player.body.setSize).toHaveBeenCalledWith(
            56,
            28,
            false
        );
    });

    it("enables world boundary collision", () => {
        const { player } = createHarness();

        expect(player.setCollideWorldBounds)
            .toHaveBeenCalledWith(true);
    });

    it("registers animation listeners", () => {
        const { player } = createHarness();

        expect(player.on).toHaveBeenCalledWith(
            "animationstart",
            expect.any(Function)
        );

        expect(player.on).toHaveBeenCalledWith(
            "animationupdate",
            expect.any(Function)
        );
    });

    it("aligns the player origin and body initially", () => {
        const { player } = createHarness();

        const anchorX = Math.round(0.5 * 256) + 21;
        const anchorY = Math.round(0.8359 * 256) + 1;

        expect(player.setOrigin).toHaveBeenCalledWith(
            anchorX / 256,
            anchorY / 256
        );

        expect(player.body.setOffset).toHaveBeenCalledWith(
            anchorX - 28,
            anchorY - 14
        );
    });

    it("updates alignment when the animation changes direction", () => {
        const { player } = createHarness();

        player.frame.name = "idle_N_00";
        player.emit("animationupdate");

        const anchorX = Math.round(0.5 * 256) - 23;
        const anchorY = Math.round(0.8359 * 256) - 3;

        expect(player.setOrigin).toHaveBeenLastCalledWith(
            anchorX / 256,
            anchorY / 256
        );

        expect(player.body.setOffset).toHaveBeenLastCalledWith(
            anchorX - 28,
            anchorY - 14
        );
    });

    it("does not change alignment for an unknown direction", () => {
        const { player } = createHarness();

        const originCalls = player.setOrigin.mock.calls.length;
        const offsetCalls = player.body.setOffset.mock.calls.length;

        player.frame.name = "idle_UNKNOWN_00";
        player.emit("animationupdate");

        expect(player.setOrigin).toHaveBeenCalledTimes(originCalls);
        expect(player.body.setOffset).toHaveBeenCalledTimes(offsetCalls);
    });

});
