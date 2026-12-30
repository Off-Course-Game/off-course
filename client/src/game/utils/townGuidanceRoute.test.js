import { describe, expect, it, vi } from "vitest";

import {
    selectTownGuidanceRoute
} from "./townGuidanceRoute.js";

const playerPosition = { x: 0, y: 0 };

function candidate(x, y) {
    return {
        type: "pirate",
        position: { x, y }
    };
}

function findRoute(candidates, navigation) {
    return selectTownGuidanceRoute({
        playerPosition,
        candidates,
        navigation
    });
}

describe("Level 1 guidance routing", () => {
    it("selects a directly reachable target", () => {
        const target = candidate(10, 0);
        const findPath = vi.fn(() => []);

        const route = findRoute([target], {
            isSegmentWalkable: () => true,
            findPath
        });

        expect(route.target).toBe(target);
        expect(route.waypoint).toEqual({
            x: 10,
            y: 0
        });
        expect(route.distance).toBe(10);
        expect(findPath).not.toHaveBeenCalled();
    });

    it("prefers the shorter legal route", () => {
        const close = candidate(10, 0);
        const reachable = candidate(20, 0);

        const route = findRoute(
            [close, reachable],
            {
                isSegmentWalkable: (from, to) =>
                    !(
                        from.x === 0 &&
                        from.y === 0 &&
                        to.x === 10 &&
                        to.y === 0
                    ),
                findPath: () => [
                    { x: 0, y: 10 },
                    { x: 10, y: 10 }
                ]
            }
        );

        expect(route.target).toBe(reachable);
        expect(route.distance).toBe(20);
    });

    it("points toward the next reachable bend", () => {
        const route = findRoute(
            [candidate(10, 0)],
            {
                isSegmentWalkable: (from, to) =>
                    !(
                        from.x === 0 &&
                        from.y === 0 &&
                        to.x > 0
                    ),
                findPath: () => [
                    { x: 0, y: 10 },
                    { x: 10, y: 10 }
                ]
            }
        );

        expect(route.waypoint).toEqual({
            x: 0,
            y: 10
        });
        expect(route.distance).toBe(30);
    });

    it("rejects an unreachable destination", () => {
        const route = findRoute(
            [candidate(10, 0)],
            {
                isSegmentWalkable: () => false,
                findPath: () => []
            }
        );

        expect(route).toBeNull();
    });

    it("rejects a blocked final segment", () => {
        const route = findRoute(
            [candidate(10, 0)],
            {
                isSegmentWalkable: (from, to) =>
                    !(
                        from.x === 0 &&
                        from.y === 0 &&
                        to.x === 10 &&
                        to.y === 0
                    ) &&
                    !(
                        from.x === 10 &&
                        from.y === 10 &&
                        to.x === 10 &&
                        to.y === 0
                    ),
                findPath: () => [
                    { x: 0, y: 10 },
                    { x: 10, y: 10 }
                ]
            }
        );

        expect(route).toBeNull();
    });

    it("does not invent a direction at the target", () => {
        const route = findRoute(
            [candidate(0, 0)],
            {
                isSegmentWalkable: () => true,
                findPath: () => []
            }
        );

        expect(route).toBeNull();
    });

    it("rejects invalid positions", () => {
        const route = findRoute(
            [candidate(NaN, 10)],
            {
                isSegmentWalkable: () => true,
                findPath: () => []
            }
        );

        expect(route).toBeNull();
    });

    it("skips invalid candidates and uses a valid one", () => {
        const validTarget = candidate(15, 0);

        const route = findRoute(
            [
                candidate(Infinity, 5),
                validTarget
            ],
            {
                isSegmentWalkable: () => true,
                findPath: () => []
            }
        );

        expect(route.target).toBe(validTarget);
        expect(route.distance).toBe(15);
    });

    it("requires the existing navigation interfaces", () => {
        const route = findRoute(
            [candidate(10, 0)],
            {
                findPath: () => []
            }
        );

        expect(route).toBeNull();
    });
});