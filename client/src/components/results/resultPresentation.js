
const LEVEL_METRICS = {
    1: [
        { key: 'score', label: 'Score', type: 'number' },
        { key: 'stones', label: 'Stones', type: 'number' },
    ],

    2: [
        {
            key: 'shipIntegrity',
            label: 'Ship Integrity',
            type: 'percentage',
        },
        {
            key: 'waterLevel',
            label: 'Water Level',
            type: 'percentage',
        },
        {
            key: 'shipReady',
            label: 'Ship Ready',
            type: 'boolean',
        },
    ],

    3: [
        {
            key: 'shipIntegrity',
            label: 'Ship Integrity',
            type: 'percentage',
        },
    ],

    4: [
        {
            key: 'mapCollected',
            label: 'Map Fragment Recovered',
            type: 'boolean',
        },
    ],

    5: [
        {
            key: 'objectiveCompleted',
            label: 'Objective Completed',
            type: 'boolean',
        },
    ],
};


function formatMetric(value, type) {
    if (type === 'boolean') {
        if (typeof value !== 'boolean') {
            return 'Unavailable';
        }

        return value ? 'Yes' : 'No';
    }

    if (type === 'percentage') {
        if (
            !Number.isFinite(value) ||
            value < 0 ||
            value > 100
        ) {
            return 'Unavailable';
        }

        return `${value}%`;
    }

    if (type === 'number') {
        if (
            !Number.isInteger(value) ||
            value < 0
        ) {
            return 'Unavailable';
        }

        return String(value);
    }

    return 'Unavailable';
}


export function getPerformanceSummary(levelId, metrics) {
    if (
        !Number.isInteger(levelId) ||
        levelId < 1 ||
        levelId > 5
    ) {
        return [];
    }

    return LEVEL_METRICS[levelId].map(
        ({ key, label, type }) => {
            const value =
                levelId === 5 && key === 'objectiveCompleted'
                    ? metrics?.objectiveCompleted ?? metrics?.treasureReady
                    : metrics?.[key];
            return {
                key,
                label,
                type,
                value,
                displayValue: formatMetric(value, type),
            };
        }
    );
}
