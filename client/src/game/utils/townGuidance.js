import {
    getTownGuidanceCandidates
} from "./townGuidanceTarget.js";

import {
    selectTownGuidanceRoute
} from "./townGuidanceRoute.js";

import {
    calculateTownHeading
} from "./townHeading.js";

/**
 * Calculate Level 1 guidance using the existing
 * target selection, navigation and heading helpers.
 *
 * Returns null when no safe direction is available.
 */
export function calculateTownGuidance({
    playerPosition,
    activePirates,
    score,
    minimumScore,
    mapDropped,
    mapCollected,
    droppedMap,
    navigation
}) {
    const candidates = getTownGuidanceCandidates({
        activePirates,
        score,
        minimumScore,
        mapDropped,
        mapCollected,
        droppedMap
    });

    const route = selectTownGuidanceRoute({
        playerPosition,
        candidates,
        navigation
    });

    if (!route) {
        return null;
    }

    const heading = calculateTownHeading(
        playerPosition,
        route.waypoint
    );

    if (!Number.isFinite(heading)) {
        return null;
    }

    return {
        heading,
        targetType: route.target.type
    };
}