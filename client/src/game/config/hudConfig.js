
export const METRIC_TYPES = Object.freeze({
    COUNTER: "counter",
    PROGRESS: "progress",
    TEXT: "text",
    STATUS: "status",
    TIMER: "timer",
    COMPASS: "compass"
});

const SHIP_INTEGRITY = Object.freeze({
    metricId: "shipIntegrity",
    label: "Ship Integrity",
    type: METRIC_TYPES.PROGRESS,
    min: 0,
    max: 100,
    unit: "%"
});

const HUD_CONFIG = {
    1: [
        {
            metricId: "stones",
            label: "Stones",
            type: METRIC_TYPES.COUNTER
        },
        {
            metricId: "score",
            label: "Score",
            type: METRIC_TYPES.COUNTER
        }
    ],

    2: [
        SHIP_INTEGRITY,
        {
            metricId: "waterLevel",
            label: "Water Level",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100,
            unit: "%"
        },
        {
            metricId: "shipReady",
            label: "Ship Ready",
            type: METRIC_TYPES.STATUS
        },
        {
            metricId: "planks",
            label: "Planks",
            type: METRIC_TYPES.COUNTER
        },
        {
            metricId: "hasHammer",
            label: "Hammer",
            type: METRIC_TYPES.STATUS
        },
        {
            metricId: "repairProgress",
            label: "Repair Progress",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100,
            unit: "%"
        }
    ],

    3: [
        SHIP_INTEGRITY,
        {
            metricId: "compassHeading",
            label: "Compass",
            type: METRIC_TYPES.COMPASS
        },
        {
            metricId: "cannonStatus",
            label: "Cannon Status",
            type: METRIC_TYPES.TEXT
        }
    ],

    4: [
        {
            metricId: "detectionStatus",
            label: "Detection Status",
            type: METRIC_TYPES.TEXT
        },
        {
            metricId: "mapCollected",
            label: "Map Collected",
            type: METRIC_TYPES.STATUS
        }
    ],

    5: [
        {
            metricId: "puzzlesSolved",
            label: "Puzzles Solved",
            type: METRIC_TYPES.COUNTER
        },
        {
            metricId: "puzzleProgress",
            label: "Puzzle Progress",
            type: METRIC_TYPES.PROGRESS,
            min: 0,
            max: 100,
            unit: "%"
        },
        {
            metricId: "treasureReady",
            label: "Treasure Ready",
            type: METRIC_TYPES.STATUS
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
            max: chaseDistanceRange.max
        });
    }

    return metrics;
}
