
export const METRIC_TYPES = Object.freeze({
    COUNTER: "counter",
    PROGRESS: "progress",
    TEXT: "text",
    STATUS: "status",
    TIMER: "timer",
    COMPASS: "compass"
});

const SHIP_INTEGRITY = {
    metricId: "shipIntegrity",
    label: "Ship Integrity",
    type: METRIC_TYPES.PROGRESS,
    min: 0,
    max: 100,
    unit: "%",
    icon: "hud-icon-ship-integrity.png"
};

const HUD_CONFIG = {
    1: [
        {
            metricId: "stones",
            label: "Stones",
            type: METRIC_TYPES.COUNTER,
            icon: "hud-icon-stones.png"
        },
        {
            metricId: "score",
            label: "Score",
            type: METRIC_TYPES.COUNTER,
            icon: "hud-icon-score.png"
        }
    ],

    2: [
        {
            metricId: "lives",
            label: "Lives",
            type: METRIC_TYPES.TEXT,
            // Each character of the value is drawn as its picture.
            symbols: { "♥": "hud-icon-heart.png", "♡": "hud-icon-heart-empty.png" }
        },
        SHIP_INTEGRITY,
        {
            metricId: "waterLevel",
            label: "Water Level",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100,
            unit: "%",
            icon: "hud-icon-water-level.png"
        },
        {
            metricId: "shipReady",
            label: "Ship Ready",
            type: METRIC_TYPES.STATUS,
            icon: "hud-icon-ship-integrity.png"
        },
        {
            metricId: "planks",
            label: "Planks",
            type: METRIC_TYPES.COUNTER,
            icon: "hud-icon-planks.png"
        },
        {
            metricId: "hasHammer",
            label: "Hammer",
            type: METRIC_TYPES.STATUS,
            icon: "hud-icon-hammer.png"
        },
        {
            metricId: "repairProgress",
            label: "Repair Progress",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100,
            unit: "%",
            icon: "hud-icon-repair.png"
        }
    ],

    3: [
        SHIP_INTEGRITY,
        {
            metricId: "compassHeading",
            label: "Compass",
            type: METRIC_TYPES.COMPASS,
            icon: "hud-icon-compass.png"
        },
        {
            metricId: "cannonStatus",
            label: "Cannon Status",
            type: METRIC_TYPES.TEXT,
            icon: "hud-icon-cannon.png"
        }
    ],

    4: [
        {
            metricId: "lives",
            label: "Lives",
            type: METRIC_TYPES.TEXT,
            symbols: { "\u2665": "hud-icon-heart.png", "\u2661": "hud-icon-heart-empty.png" }
        },
        {
            metricId: "mapDirection",
            label: "Map",
            type: METRIC_TYPES.TEXT,
            icon: "hud-icon-compass.png"
        },
        {
            metricId: "detectionStatus",
            label: "Detection Status",
            type: METRIC_TYPES.TEXT,
            icon: "hud-icon-detection.png"
        },
        {
            metricId: "mapCollected",
            label: "Map Collected",
            type: METRIC_TYPES.STATUS,
            icon: "hud-icon-map.png"
        }
    ],

    5: [
        {
            metricId: "puzzlesSolved",
            label: "Puzzles Solved",
            type: METRIC_TYPES.COUNTER,
            icon: "hud-icon-puzzle.png"
        },
        {
            metricId: "puzzleProgress",
            label: "Puzzle Progress",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100,
            unit: "%",
            icon: "hud-icon-puzzle.png"
        },
        {
            metricId: "treasureReady",
            label: "Treasure Ready",
            type: METRIC_TYPES.STATUS,
            icon: "hud-icon-treasure.png"
        }
    ]
};

/**
 * Returns independent metric definitions for a level.
 * Gameplay-specific ranges must come from approved
 * level configuration.
 */
export function getHudConfig(levelId, options = {}) {
    if (
        !Number.isInteger(levelId) ||
        !Object.hasOwn(HUD_CONFIG, levelId)
    ) {
        throw new RangeError("Invalid level ID");
    }

    const metrics = HUD_CONFIG[levelId].map(
        metric => ({ ...metric })
    );

    if (levelId === 1) {
        const { chaseDistanceRange } = options;

        if (
            !chaseDistanceRange ||
            !Number.isFinite(chaseDistanceRange.min) ||
            !Number.isFinite(chaseDistanceRange.max) ||
            chaseDistanceRange.max <= chaseDistanceRange.min
        ) {
            throw new RangeError(
                "A valid chase distance range is required"
            );
        }

        metrics.push({
            metricId: "chaseDistance",
            label: "Chase Distance",
            type: METRIC_TYPES.PROGRESS,
            min: chaseDistanceRange.min,
            max: chaseDistanceRange.max,
            icon: "hud-icon-chase-distance.png"
        });
    }

    return metrics;
}
