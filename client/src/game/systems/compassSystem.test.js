import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import {
    normalizeHeading,
    DIRECTION_HEADINGS,
    createCompassPublisher,
    COMPASS_HEADING_CHANGED
} from "./compassSystem.js";

import { eventBus } from "../utils/eventBus.js";

vi.mock("../utils/eventBus.js", () => ({
    eventBus: {
        emit: vi.fn()
    }
}));

function createScene(levelId = 5, attemptId = "attempt-1") {
    return {
        levelId,
        attemptId,
        time: {
            now: 0
        }
    };
}

describe("Compass System", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("maps directions to their correct headings", () => {
        expect(DIRECTION_HEADINGS).toEqual({
            N: 0,
            NE: 45,
            E: 90,
            SE: 135,
            S: 180,
            SW: 225,
            W: 270,
            NW: 315
        });
    });

    it("normalizes headings to the range 0-359 degrees", () => {
        expect(normalizeHeading(0)).toBe(0);
        expect(normalizeHeading(360)).toBe(0);
        expect(normalizeHeading(450)).toBe(90);
        expect(normalizeHeading(-90)).toBe(270);
        expect(normalizeHeading(-360)).toBe(0);
        expect(normalizeHeading(137.5)).toBe(137.5);
    });

    it("rejects invalid headings", () => {
        expect(normalizeHeading(undefined)).toBeNull();
        expect(normalizeHeading(null)).toBeNull();
        expect(normalizeHeading(NaN)).toBeNull();
        expect(normalizeHeading(Infinity)).toBeNull();
        expect(normalizeHeading("N")).toBeNull();
    });

    it("publishes the heading with the active level and attempt", () => {
        const scene = createScene();
        const publish = createCompassPublisher(scene);

        publish(180);

        expect(eventBus.emit).toHaveBeenCalledTimes(1);

        expect(eventBus.emit).toHaveBeenCalledWith(
            COMPASS_HEADING_CHANGED,
            {
                levelId: 5,
                attemptId: "attempt-1",
                data: {
                    heading: 180
                }
            }
        );
    });

    it("does not publish duplicate headings", () => {
        const scene = createScene();
        const publish = createCompassPublisher(scene);

        publish(90);

        scene.time.now = 200;

        publish(90);
        publish(450);

        expect(eventBus.emit).toHaveBeenCalledTimes(1);
    });

    it("limits the frequency of heading updates", () => {
        const scene = createScene();
        const publish = createCompassPublisher(scene);

        publish(0);

        scene.time.now = 50;
        publish(90);

        expect(eventBus.emit).toHaveBeenCalledTimes(1);

        scene.time.now = 100;
        publish(90);

        expect(eventBus.emit).toHaveBeenCalledTimes(2);
    });

    it("supports different levels and independent attempts", () => {
        const cave = createScene(5, "cave-attempt");
        const sea = createScene(3, "sea-attempt");

        const publishCave = createCompassPublisher(cave);
        const publishSea = createCompassPublisher(sea);

        publishCave(180);
        publishSea(137.5);

        expect(eventBus.emit).toHaveBeenCalledTimes(2);

        expect(eventBus.emit).toHaveBeenLastCalledWith(
            COMPASS_HEADING_CHANGED,
            {
                levelId: 3,
                attemptId: "sea-attempt",
                data: {
                    heading: 137.5
                }
            }
        );
    });
});
