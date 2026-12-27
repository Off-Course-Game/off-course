import { describe, expect, it } from "vitest";

import {
    calculateTownGuidance
} from "./townGuidance.js";

function pirate(x, y) {
    return {
        sprite: {
            x,
            y,
            active: true
        }
    };
}

const navigation = {
    isSegmentWalkable: () => true,
    findPath: () => []
};

function guidance(overrides = {}) {
    return calculateTownGuidance({
        playerPosition: { x: 0, y: 0 },
        activePirates: [pirate(20, 0)],
        score: 0,
        minimumScore: 300,
        mapDropped: false,
        mapCollected: false,
        droppedMap: null,
        navigation,
        ...overrides
    });
}

describe("Level 1 combined guidance", () => {
    it.each([
        [0, -20, 0],
        [20, 0, 90],
        [0, 20, 180],
        [-20, 0, 270]
    ])(
        "points to (%i, %i) at %i degrees",
        (x, y, expectedHeading) => {
            expect(
                guidance({
                    activePirates: [pirate(x, y)]
                })
            ).toEqual({
                heading: expectedHeading,
                targetType: "pirate"
            });
        }
    );

    it("prioritizes pirates while score is insufficient", () => {
        expect(
            guidance({
                score: 100,
                mapDropped: true,
                droppedMap: {
                    x: 0,
                    y: -10,
                    active: true
                }
            })
        ).toEqual({
            heading: 90,
            targetType: "pirate"
        });
    });

    it("switches to the map at the required score", () => {
        expect(
            guidance({
                score: 300,
                mapDropped: true,
                droppedMap: {
                    x: 0,
                    y: -10,
                    active: true
                }
            })
        ).toEqual({
            heading: 0,
            targetType: "map"
        });
    });

    it("chooses the nearest reachable pirate", () => {
        expect(
            guidance({
                activePirates: [
                    pirate(30, 0),
                    pirate(0, -10)
                ]
            })
        ).toEqual({
            heading: 0,
            targetType: "pirate"
        });
    });

    it("returns null without active pirates", () => {
        expect(
            guidance({
                activePirates: []
            })
        ).toBeNull();
    });

    it("returns null when no legal path exists", () => {
        expect(
            guidance({
                navigation: {
                    isSegmentWalkable: () => false,
                    findPath: () => []
                }
            })
        ).toBeNull();
    });

    it("returns null after the map is collected", () => {
        expect(
            guidance({
                score: 300,
                mapCollected: true
            })
        ).toBeNull();
    });
});