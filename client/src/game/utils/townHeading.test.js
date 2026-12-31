import { describe, expect, it } from "vitest";

import {
    calculateTownHeading
} from "./townHeading.js";

describe("calculateTownHeading", () => {
    const origin = { x: 100, y: 100 };

    it.each([
        [{ x: 100, y: 90 }, 0],
        [{ x: 110, y: 90 }, 45],
        [{ x: 110, y: 100 }, 90],
        [{ x: 110, y: 110 }, 135],
        [{ x: 100, y: 110 }, 180],
        [{ x: 90, y: 110 }, 225],
        [{ x: 90, y: 100 }, 270],
        [{ x: 90, y: 90 }, 315]
    ])(
        "calculates the expected compass heading",
        (target, expected) => {
            expect(
                calculateTownHeading(origin, target)
            ).toBeCloseTo(expected);
        }
    );

    it("returns null for identical positions", () => {
        expect(
            calculateTownHeading(origin, origin)
        ).toBeNull();
    });

    it("rejects invalid positions", () => {
        expect(
            calculateTownHeading(
                { x: NaN, y: 100 },
                origin
            )
        ).toBeNull();

        expect(
            calculateTownHeading(null, origin)
        ).toBeNull();
    });
});