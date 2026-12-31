
import { describe, it, expect, vi } from "vitest";
import { createPlayerAnimations } from "./playerAnimations.js";

const DIRECTIONS = [
    "N", "NE", "E", "SE",
    "S", "SW", "W", "NW"
];

const FRAME_RATES = {
    idle: 12,
    walk: 12,
    run: 16
};

function createFrames(action, directions = DIRECTIONS) {
    return directions.flatMap(direction =>
        Array.from(
            { length: 16 },
            (_, index) =>
                `${action}_${direction}_${String(index).padStart(2, "0")}`
        )
    );
}

function createHarness({
    framesByTexture = {},
    existingAnimations = []
} = {}) {
    const createdAnimations = [];
    const existing = new Set(existingAnimations);

    const scene = {
        textures: {
            get: vi.fn(textureKey => ({
                getFrameNames: vi.fn(
                    () => framesByTexture[textureKey] || []
                )
            }))
        },

        anims: {
            exists: vi.fn(key => existing.has(key)),

            create: vi.fn(config => {
                createdAnimations.push(config);
                existing.add(config.key);
            })
        }
    };

    return {
        scene,
        createdAnimations
    };
}

function createAllFrames() {
    return Object.fromEntries(
        Object.keys(FRAME_RATES).map(action => [
            `player-${action}`,
            createFrames(action)
        ])
    );
}

describe("PlayerAnimations", () => {

    it("creates all 24 animations", () => {
        const { scene, createdAnimations } = createHarness({
            framesByTexture: createAllFrames()
        });

        createPlayerAnimations(scene);

        expect(createdAnimations).toHaveLength(24);
    });

    it("creates animations for all eight directions", () => {
        const { scene, createdAnimations } = createHarness({
            framesByTexture: createAllFrames()
        });

        createPlayerAnimations(scene);

        for (const action of Object.keys(FRAME_RATES)) {
            for (const direction of DIRECTIONS) {
                expect(
                    createdAnimations.some(
                        animation =>
                            animation.key ===
                            `player-${action}-${direction}`
                    )
                ).toBe(true);
            }
        }
    });

    it("creates animations with 16 frames each", () => {
        const { scene, createdAnimations } = createHarness({
            framesByTexture: createAllFrames()
        });

        createPlayerAnimations(scene);

        for (const animation of createdAnimations) {
            expect(animation.frames).toHaveLength(16);
            expect(animation.repeat).toBe(-1);
        }
    });

    it("uses the correct frame rate for each action", () => {
        const { scene, createdAnimations } = createHarness({
            framesByTexture: createAllFrames()
        });

        createPlayerAnimations(scene);

        for (const animation of createdAnimations) {
            const action = animation.key.split("-")[1];

            expect(animation.frameRate).toBe(
                FRAME_RATES[action]
            );
        }
    });

    it("sorts animation frames correctly", () => {
        const framesByTexture = createAllFrames();

        framesByTexture["player-idle"] = [
            "idle_S_10",
            "idle_S_02",
            "idle_S_01"
        ];

        const { scene, createdAnimations } = createHarness({
            framesByTexture
        });

        createPlayerAnimations(scene);

        const animation = createdAnimations.find(
            item => item.key === "player-idle-S"
        );

        expect(
            animation.frames.map(frame => frame.frame)
        ).toEqual([
            "idle_S_01",
            "idle_S_02",
            "idle_S_10"
        ]);
    });

    it("skips directions without available frames", () => {
        const { scene, createdAnimations } = createHarness({
            framesByTexture: {
                "player-idle": ["idle_S_00"],
                "player-walk": ["walk_N_00"],
                "player-run": ["run_E_00"]
            }
        });

        createPlayerAnimations(scene);

        expect(createdAnimations).toHaveLength(3);

        expect(
            createdAnimations.map(animation => animation.key)
        ).toEqual([
            "player-idle-S",
            "player-walk-N",
            "player-run-E"
        ]);
    });

    it("does not recreate existing animations", () => {
        const framesByTexture = createAllFrames();

        const { scene, createdAnimations } = createHarness({
            framesByTexture
        });

        createPlayerAnimations(scene);

        expect(createdAnimations).toHaveLength(24);

        createPlayerAnimations(scene);

        expect(createdAnimations).toHaveLength(24);
    });

});
