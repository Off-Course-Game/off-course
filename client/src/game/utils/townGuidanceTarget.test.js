import { describe, expect, it } from "vitest";

import {
    getTownGuidanceCandidates
} from "./townGuidanceTarget.js";

const pirate = (x, y, active = true) => ({
    sprite: { x, y, active }
});

const baseState = {
    activePirates: [
        pirate(100, 200),
        pirate(300, 400)
    ],
    score: 100,
    minimumScore: 300,
    mapDropped: false,
    mapCollected: false,
    droppedMap: null
};

describe("Level 1 guidance targets", () => {
    it("targets pirates below the required score", () => {
        const result = getTownGuidanceCandidates(
            baseState
        );

        expect(result).toHaveLength(2);
        expect(result[0].type).toBe("pirate");
    });

    it("prioritizes pirates when the map dropped but score is insufficient", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            mapDropped: true,
            droppedMap: {
                x: 500,
                y: 600,
                active: true
            }
        });

        expect(result).toHaveLength(2);

        expect(result.every(
            target => target.type === "pirate"
        )).toBe(true);
    });

    it("targets the map once enough score is reached", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            score: 300,
            mapDropped: true,
            droppedMap: {
                x: 500,
                y: 600,
                active: true
            }
        });

        expect(result).toEqual([{
            type: "map",
            position: { x: 500, y: 600 }
        }]);
    });

    it("keeps targeting pirates until the map drops", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            score: 400
        });

        expect(result).toHaveLength(2);
        expect(result[0].type).toBe("pirate");
    });

    it("does not target anything after the winning conditions are met", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            score: 300,
            mapCollected: true
        });

        expect(result).toEqual([]);
    });

    it("does not target an unavailable map", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            score: 300,
            mapDropped: true,
            droppedMap: null
        });

        expect(result).toEqual([]);
    });

    it("ignores inactive pirates", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            activePirates: [
                pirate(100, 200, false),
                pirate(300, 400)
            ]
        });

        expect(result).toHaveLength(1);

        expect(result[0].position).toEqual({
            x: 300,
            y: 400
        });
    });

    it("returns no candidates when no pirates remain", () => {
        const result = getTownGuidanceCandidates({
            ...baseState,
            activePirates: []
        });

        expect(result).toEqual([]);
    });
});