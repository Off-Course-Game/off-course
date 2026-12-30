/**
 * Return valid guidance candidates for Level 1.
 *
 * When the required score has been reached and
 * the map is available, the map has priority.
 *
 * Otherwise, guide the player toward active pirates.
 *
 * Route selection belongs to the navigation system.
 */
export function getTownGuidanceCandidates({
    activePirates,
    score,
    minimumScore,
    mapDropped,
    mapCollected,
    droppedMap
}) {
    if (
        !Number.isFinite(score) ||
        !Number.isFinite(minimumScore) ||
        minimumScore < 0
    ) {
        return [];
    }

    const hasRequiredScore = score >= minimumScore;

    if (hasRequiredScore && mapCollected) {
        return [];
    }

    if (hasRequiredScore && mapDropped) {
        if (
            !droppedMap?.active ||
            !Number.isFinite(droppedMap.x) ||
            !Number.isFinite(droppedMap.y)
        ) {
            return [];
        }

        return [{
            type: "map",
            position: {
                x: droppedMap.x,
                y: droppedMap.y
            }
        }];
    }

    if (!Array.isArray(activePirates)) {
        return [];
    }

    return activePirates
        .filter(pirate =>
            pirate?.sprite?.active &&
            Number.isFinite(pirate.sprite.x) &&
            Number.isFinite(pirate.sprite.y)
        )
        .map(pirate => ({
            type: "pirate",
            position: {
                x: pirate.sprite.x,
                y: pirate.sprite.y
            }
        }));
}