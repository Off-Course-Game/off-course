
import { describe, it, expect, vi } from "vitest";
import { createMovementSystem } from "./movementSystem.js";

function createHarness({
    movement = { x: 0, y: 0 },
    runPressed = false,
    walkSpeed = 180,
    runSpeed = 300,
    allowRunning = true
} = {}) {
    let currentMovement = movement;
    let currentRunPressed = runPressed;

    const player = {
        body: {}, // Mock of an existing Arcade Physics Body
        anims: {
            resume: vi.fn(),
            pause: vi.fn()
        },
        play: vi.fn(),
        setVelocity: vi.fn()
    };

    const inputSystem = {
        getMovementInput: vi.fn(() => currentMovement),
        isRunPressed: vi.fn(() => currentRunPressed)
    };

    const system = createMovementSystem({
        player,
        inputSystem,
        walkSpeed,
        runSpeed,
        allowRunning
    });

    return {
        system,
        player,
        inputSystem,
        setMovement(value) {
            currentMovement = value;
        },
        setRunPressed(value) {
            currentRunPressed = value;
        }
    };
}

describe("MovementSystem", () => {

    it("does not process movement before start", () => {
        const { system, player, inputSystem } = createHarness();

        system.update(16);

        expect(inputSystem.getMovementInput).not.toHaveBeenCalled();
        expect(player.setVelocity).not.toHaveBeenCalled();
    });

    it("starts with idle animation facing south", () => {
        const { system, player } = createHarness();

        system.start();

        expect(player.anims.resume).toHaveBeenCalledOnce();
        expect(player.play).toHaveBeenCalledWith(
            "player-idle-S",
            false
        );
    });

    it("moves north at walking speed", () => {
        const { system, player, setMovement } = createHarness();

        setMovement({ x: 0, y: -1 });

        system.start();
        system.update(16);

        expect(player.play).toHaveBeenLastCalledWith(
            "player-walk-N",
            true
        );

        expect(player.setVelocity).toHaveBeenLastCalledWith(
            0,
            -180
        );
    });

    it("normalizes diagonal movement", () => {
        const { system, player, setMovement } = createHarness();

        setMovement({ x: 1, y: 1 });

        system.start();
        system.update(16);

        const [vx, vy] =
            player.setVelocity.mock.lastCall;

        expect(vx).toBeCloseTo(180 / Math.sqrt(2));
        expect(vy).toBeCloseTo(180 / Math.sqrt(2));

        expect(Math.hypot(vx, vy)).toBeCloseTo(180);
    });

    it("uses running speed when running is enabled", () => {
        const { system, player, setMovement } = createHarness({
            runPressed: true,
            allowRunning: true
        });

        setMovement({ x: 1, y: 0 });

        system.start();
        system.update(16);

        expect(player.play).toHaveBeenLastCalledWith(
            "player-run-E",
            true
        );

        expect(player.setVelocity).toHaveBeenLastCalledWith(
            300,
            0
        );
    });

    it("does not run when running is disabled", () => {
        const { system, player, inputSystem, setMovement } =
            createHarness({
                runPressed: true,
                allowRunning: false
            });

        setMovement({ x: 1, y: 0 });

        system.start();
        system.update(16);

        expect(inputSystem.isRunPressed).not.toHaveBeenCalled();

        expect(player.play).toHaveBeenLastCalledWith(
            "player-walk-E",
            true
        );

        expect(player.setVelocity).toHaveBeenLastCalledWith(
            180,
            0
        );
    });

    it("keeps the last direction when the player stops", () => {
        const { system, player, setMovement } = createHarness();

        system.start();

        setMovement({ x: 1, y: 0 });
        system.update(16);

        setMovement({ x: 0, y: 0 });
        system.update(16);

        expect(player.play).toHaveBeenLastCalledWith(
            "player-idle-E",
            true
        );

        expect(player.setVelocity).toHaveBeenLastCalledWith(
            0,
            0
        );
    });

    it("does not update movement while paused", () => {
        const { system, player, inputSystem, setMovement } =
            createHarness();

        system.start();

        setMovement({ x: 1, y: 0 });
        system.update(16);

        system.pause();

        const inputCalls =
            inputSystem.getMovementInput.mock.calls.length;

        const animationCalls =
            player.play.mock.calls.length;

        system.update(16);

        expect(inputSystem.getMovementInput).toHaveBeenCalledTimes(
            inputCalls
        );

        expect(player.play).toHaveBeenCalledTimes(animationCalls);
        expect(player.setVelocity).toHaveBeenLastCalledWith(0, 0);
        expect(player.anims.pause).toHaveBeenCalledOnce();
    });

    it("resumes movement after pause", () => {
        const { system, player, inputSystem, setMovement } =
            createHarness();

        system.start();
        system.pause();

        setMovement({ x: 1, y: 0 });

        system.resume();
        system.update(16);

        expect(player.setVelocity).toHaveBeenLastCalledWith(
            180,
            0
        );

        expect(inputSystem.getMovementInput).toHaveBeenCalledOnce();
    });

    it("resets the direction to south", () => {
        const { system, player, setMovement } = createHarness();

        system.start();

        setMovement({ x: 1, y: -1 });
        system.update(16);

        system.reset();
        system.start();

        expect(player.play).toHaveBeenLastCalledWith(
            "player-idle-S",
            false
        );

        expect(player.setVelocity).toHaveBeenLastCalledWith(0, 0);
    });

    it("stops movement after destroy", () => {
        const { system, player, inputSystem } = createHarness();

        system.start();
        system.destroy();

        const calls =
            inputSystem.getMovementInput.mock.calls.length;

        system.update(16);

        expect(inputSystem.getMovementInput).toHaveBeenCalledTimes(calls);
        expect(player.setVelocity).toHaveBeenLastCalledWith(0, 0);
    });

    it("handles destroy after Phaser removes player resources", () => {
        const { system, player, inputSystem } = createHarness();

        system.start();

        player.body = undefined;
        player.anims = undefined;

        expect(() => system.destroy()).not.toThrow();

        player.setVelocity.mockClear();

        system.update(16);

        expect(player.setVelocity).not.toHaveBeenCalled();
        expect(inputSystem.getMovementInput).not.toHaveBeenCalled();
    });
});
