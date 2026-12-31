import { describe, expect, it } from "vitest";

import { GAME_EVENTS } from "./gameEvents.js";

describe("GAME_EVENTS", () => {
    it("contains exactly 15 shared events", () => {
        expect(Object.keys(GAME_EVENTS)).toHaveLength(15);
    });

    it("contains all agreed lifecycle events", () => {
        expect(GAME_EVENTS).toMatchObject({
            LEVEL_READY: "LEVEL_READY",
            LEVEL_LOAD_FAILED: "LEVEL_LOAD_FAILED",
            LEVEL_DESTROYED: "LEVEL_DESTROYED",
            LEVEL_STARTED: "LEVEL_STARTED"
        });
    });

    it("contains all agreed gameplay events", () => {
        expect(GAME_EVENTS).toMatchObject({
            METRIC_CHANGED: "METRIC_CHANGED",
            OBJECTIVE_CHANGED: "OBJECTIVE_CHANGED",
            INTERACTION_AVAILABLE: "INTERACTION_AVAILABLE",
            FAULT_CREATED: "FAULT_CREATED",
            FAULT_RESOLVED: "FAULT_RESOLVED",
            SHIP_READY: "SHIP_READY",
            TIMER_UPDATED: "TIMER_UPDATED"
        });
    });

    it("contains the agreed result and pause events", () => {
        expect(GAME_EVENTS).toMatchObject({
            LEVEL_COMPLETED: "LEVEL_COMPLETED",
            LEVEL_FAILED: "LEVEL_FAILED",
            GAME_PAUSED: "GAME_PAUSED",
            GAME_RESUMED: "GAME_RESUMED"
        });
    });

    it("is immutable", () => {
        expect(Object.isFrozen(GAME_EVENTS)).toBe(true);
    });

    it("contains unique event names", () => {
        const values = Object.values(GAME_EVENTS);

        expect(new Set(values).size).toBe(values.length);
    });
});