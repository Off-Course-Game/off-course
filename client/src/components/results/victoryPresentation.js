const REQUIRED_LEVELS = [1, 2, 3, 4, 5];

export function isVictoryConfirmed(progress) {
    if (
        progress?.gameCompleted !== true ||
        progress.currentLevel !== 5 ||
        !Array.isArray(progress.completedLevels) ||
        !Array.isArray(progress.levelResults)
    ) {
        return false;
    }

    return (
        progress.completedLevels.length === REQUIRED_LEVELS.length &&
        progress.levelResults.length === REQUIRED_LEVELS.length &&
        REQUIRED_LEVELS.every(
            (levelId, index) =>
                progress.completedLevels[index] === levelId &&
                progress.levelResults.filter(
                    (entry) => entry?.levelId === levelId
                ).length === 1
        )
    );
}

function getSavedMetrics(progress, levelId) {
    return progress.levelResults.find(
        (entry) => entry?.levelId === levelId
    )?.metrics;
}

function formatCounter(value) {
    return Number.isInteger(value) && value >= 0
        ? String(value)
        : 'Unavailable';
}

function formatPercentage(value) {
    return Number.isFinite(value) &&
        value >= 0 &&
        value <= 100
        ? `${value}%`
        : 'Unavailable';
}

export function getVictorySummary(progress) {
    if (!isVictoryConfirmed(progress)) {
        return null;
    }

    const townMetrics = getSavedMetrics(progress, 1);
    const seaMetrics = getSavedMetrics(progress, 3);
    const fortressMetrics = getSavedMetrics(progress, 4);
    const caveMetrics = getSavedMetrics(progress, 5);

    const achievements = [
        {
            key: 'levels',
            label: 'All 5 Levels Completed',
            icon: 'medal-levels.svg',
            achieved: true,
        },
        {
            key: 'map',
            label: 'Map Fragment Recovered',
            icon: 'medal-map.svg',
            achieved: fortressMetrics?.mapCollected === true,
        },
        {
            key: 'objective',
            label: 'Final Objective Completed',
            icon: 'medal-puzzle.svg',
            achieved:
                caveMetrics?.objectiveCompleted === true ||
                caveMetrics?.treasureReady === true,
        },
    ].filter((achievement) => achievement.achieved);

    const metrics = [
        {
            key: 'levelsCompleted',
            label: 'Levels Completed',
            icon: 'medal-levels.svg',
            displayValue: `${progress.completedLevels.length}/${REQUIRED_LEVELS.length}`,
        },
        {
            key: 'score',
            label: 'Chase Score',
            icon: 'medal-score.svg',
            displayValue: formatCounter(townMetrics?.score),
        },
        {
            key: 'shipIntegrity',
            label: 'Ship Integrity',
            icon: 'medal-ship.svg',
            displayValue: formatPercentage(seaMetrics?.shipIntegrity),
        },
    ];

    return {
        achievements,
        metrics,
    };
}
