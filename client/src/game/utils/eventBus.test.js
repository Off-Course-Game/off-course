
import {
    afterEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

vi.mock("phaser", () => {
    class MockEventEmitter {
        constructor() {
            this.listeners = new Map();
        }

        on(event, callback, context) {
            const listeners = this.listeners.get(event) || [];

            listeners.push({ callback, context });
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
            const listeners = [
                ...(this.listeners.get(event) || [])
            ];

            for (const listener of listeners) {
                listener.callback.apply(listener.context, args);
            }

            return listeners.length > 0;
        }

        removeAllListeners() {
            this.listeners.clear();
            return this;
        }
    }

    return {
        default: {
            Events: {
                EventEmitter: MockEventEmitter
            }
        }
    };
});

import { eventBus } from "./eventBus.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

describe("Shared Event Bus", () => {
    afterEach(() => {
        eventBus.removeAllListeners();
    });

    it("uses one shared Event Bus instance", async () => {
        const first = eventBus;
        const second = await import("./eventBus.js");

        expect(second.eventBus).toBe(first);
    });

    it("delivers events to registered listeners", () => {
        const listener = vi.fn();

        eventBus.on(GAME_EVENTS.LEVEL_READY, listener);

        const payload = {
            levelId: 1,
            attemptId: "attempt-test",
            data: {
                status: "READY"
            }
        };

        eventBus.emit(GAME_EVENTS.LEVEL_READY, payload);

        expect(listener).toHaveBeenCalledOnce();
        expect(listener).toHaveBeenCalledWith(payload);

        eventBus.off(GAME_EVENTS.LEVEL_READY, listener);
    });

    it("removes only the requested listener", () => {
        const firstListener = vi.fn();
        const secondListener = vi.fn();

        eventBus.on(GAME_EVENTS.LEVEL_READY, firstListener);
        eventBus.on(GAME_EVENTS.LEVEL_READY, secondListener);

        eventBus.off(GAME_EVENTS.LEVEL_READY, firstListener);

        eventBus.emit(GAME_EVENTS.LEVEL_READY, {});

        expect(firstListener).not.toHaveBeenCalled();
        expect(secondListener).toHaveBeenCalledOnce();

        eventBus.off(GAME_EVENTS.LEVEL_READY, secondListener);
    });
});
