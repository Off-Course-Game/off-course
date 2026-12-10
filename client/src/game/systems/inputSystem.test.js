
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import { createInputSystem } from "./inputSystem.js";

function createKey() {
    const listeners = new Map();

    const key = {
        isDown: false,

        on: vi.fn((event, callback) => {
            if (!listeners.has(event)) {
                listeners.set(event, new Set());
            }

            listeners.get(event).add(callback);
            return key;
        }),

        off: vi.fn((event, callback) => {
            listeners.get(event)?.delete(callback);
            return key;
        }),

        reset: vi.fn(() => {
            key.isDown = false;
        }),

        emit(event, ...args) {
            for (const callback of [...(listeners.get(event) || [])]) {
                callback(...args);
            }
        }
    };

    return key;
}

function createHarness() {
    const keys = {};

    const keyboard = {
        addKey: vi.fn((code) => {
            const key = createKey();
            keys[code] = key;
            return key;
        }),

        addKeys: vi.fn((definitions) => {
            const result = {};

            for (const [name, code] of Object.entries(definitions)) {
                const key = createKey();

                result[name] = key;
                keys[code] = key;
            }

            return result;
        })
    };

    const scene = {
        input: {
            keyboard
        }
    };

    const system = createInputSystem({ scene });

    return {
        system,
        keyboard,
        keys
    };
}

describe("InputSystem", () => {

    beforeEach(() => {
        vi.stubGlobal("document", {
            activeElement: null
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("does not accept input before start", () => {
        const { system, keys } = createHarness();

        keys.RIGHT.isDown = true;
        keys.SHIFT.isDown = true;

        expect(system.getMovementInput()).toEqual({
            x: 0,
            y: 0
        });

        expect(system.isRunPressed()).toBe(false);
    });

    it("reads movement keys correctly", () => {
        const { system, keys } = createHarness();

        system.start();

        keys.UP.isDown = true;
        keys.RIGHT.isDown = true;

        expect(system.getMovementInput()).toEqual({
            x: 1,
            y: -1
        });
    });

    it("calculates opposite movement keys correctly", () => {
        const { system, keys } = createHarness();

        system.start();

        keys.LEFT.isDown = true;
        keys.RIGHT.isDown = true;

        expect(system.getMovementInput()).toEqual({
            x: 0,
            y: 0
        });
    });

    it("detects the run key", () => {
        const { system, keys } = createHarness();

        system.start();

        keys.SHIFT.isDown = true;

        expect(system.isRunPressed()).toBe(true);
    });

    it("ignores movement and running when an input is focused", () => {
        const { system, keys } = createHarness();

        system.start();

        document.activeElement = {
            matches: () => true,
            isContentEditable: false
        };

        keys.RIGHT.isDown = true;
        keys.SHIFT.isDown = true;

        expect(system.getMovementInput()).toEqual({
            x: 0,
            y: 0
        });

        expect(system.isRunPressed()).toBe(false);
    });

    it("triggers interaction callbacks when E is pressed", () => {
        const { system, keys } = createHarness();

        const callback = vi.fn();

        system.onInteractPressed(callback);
        system.start();

        keys.E.emit("down", keys.E, {
            repeat: false,
            target: null
        });

        expect(callback).toHaveBeenCalledOnce();
    });

    it("ignores repeated interaction key events", () => {
        const { system, keys } = createHarness();

        const callback = vi.fn();

        system.onInteractPressed(callback);
        system.start();

        keys.E.emit("down", keys.E, {
            repeat: true,
            target: null
        });

        expect(callback).not.toHaveBeenCalled();
    });

    it("ignores interaction when a form control is focused", () => {
        const { system, keys } = createHarness();

        const callback = vi.fn();

        system.onInteractPressed(callback);
        system.start();

        keys.E.emit("down", keys.E, {
            repeat: false,
            target: {
                matches: () => true,
                isContentEditable: false
            }
        });

        expect(callback).not.toHaveBeenCalled();
    });

    it("supports unsubscribing interaction callbacks", () => {
        const { system, keys } = createHarness();

        const callback = vi.fn();

        const unsubscribe = system.onInteractPressed(callback);

        system.start();
        unsubscribe();

        keys.E.emit("down", keys.E, {
            repeat: false,
            target: null
        });

        expect(callback).not.toHaveBeenCalled();
    });

    it("pause disables input and resets all keys", () => {
        const { system, keys } = createHarness();

        const callback = vi.fn();

        system.onInteractPressed(callback);
        system.start();

        keys.RIGHT.isDown = true;
        keys.SHIFT.isDown = true;
        keys.E.isDown = true;

        system.pause();

        expect(system.getMovementInput()).toEqual({
            x: 0,
            y: 0
        });

        expect(system.isRunPressed()).toBe(false);

        expect(keys.E.reset).toHaveBeenCalled();
        expect(keys.SHIFT.reset).toHaveBeenCalled();
        expect(keys.RIGHT.reset).toHaveBeenCalled();

        keys.E.emit("down", keys.E, {
            repeat: false,
            target: null
        });

        expect(callback).not.toHaveBeenCalled();
    });

    it("resume reactivates input", () => {
        const { system, keys } = createHarness();

        system.start();
        system.pause();
        system.resume();

        keys.RIGHT.isDown = true;

        expect(system.getMovementInput()).toEqual({
            x: 1,
            y: 0
        });
    });

    it("reset returns the system to an inactive state", () => {
        const { system, keys } = createHarness();

        system.start();

        keys.RIGHT.isDown = true;

        system.reset();

        expect(system.getMovementInput()).toEqual({
            x: 0,
            y: 0
        });
    });

    it("destroy disables input and removes the interaction listener", () => {
        const { system, keys } = createHarness();

        const callback = vi.fn();

        system.onInteractPressed(callback);
        system.start();

        system.destroy();

        expect(keys.E.off).toHaveBeenCalledWith(
            "down",
            expect.any(Function)
        );

        expect(system.getMovementInput()).toEqual({
            x: 0,
            y: 0
        });

        keys.E.emit("down", keys.E, {
            repeat: false,
            target: null
        });

        expect(callback).not.toHaveBeenCalled();
    });

});
