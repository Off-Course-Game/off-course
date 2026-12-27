/**
 * Select the shortest reachable guidance route.
 *
 * Reuses the existing town navigation system.
 * Returns a reachable waypoint or null when
 * no valid route is available.
 */

function isValidPoint(point) {
    return (
        Number.isFinite(point?.x) &&
        Number.isFinite(point?.y)
    );
}

function distanceBetween(from, to) {
    return Math.hypot(
        to.x - from.x,
        to.y - from.y
    );
}

export function selectTownGuidanceRoute({
    playerPosition,
    candidates,
    navigation
}) {
    if (
        !isValidPoint(playerPosition) ||
        !Array.isArray(candidates) ||
        typeof navigation?.findPath !== "function" ||
        typeof navigation?.isSegmentWalkable !== "function"
    ) {
        return null;
    }

    let bestRoute = null;

    for (const candidate of candidates) {
        const destination = candidate?.position;

        if (!isValidPoint(destination)) {
            continue;
        }

        const isDirectRoute =
            navigation.isSegmentWalkable(
                playerPosition,
                destination
            );

        const path = isDirectRoute
            ? [destination]
            : navigation.findPath(
                playerPosition,
                destination
            );

        if (
            !Array.isArray(path) ||
            path.length === 0 ||
            !path.every(isValidPoint)
        ) {
            continue;
        }

        const points = isDirectRoute
            ? path
            : [...path, destination];

        let previous = playerPosition;
        let totalDistance = 0;
        let validRoute = true;

        for (const point of points) {
            if (!navigation.isSegmentWalkable(
                previous,
                point
            )) {
                validRoute = false;
                break;
            }

            totalDistance += distanceBetween(
                previous,
                point
            );

            previous = point;
        }

        if (!validRoute || totalDistance === 0) {
            continue;
        }

        let waypoint = null;

        // Choose the farthest point that remains
        // directly reachable from the player.
        for (const point of points) {
            if (!navigation.isSegmentWalkable(
                playerPosition,
                point
            )) {
                break;
            }

            if (
                distanceBetween(
                    playerPosition,
                    point
                ) > 0
            ) {
                waypoint = point;
            }
        }

        if (!waypoint) {
            continue;
        }

        if (
            !bestRoute ||
            totalDistance < bestRoute.distance
        ) {
            bestRoute = {
                target: candidate,
                waypoint: {
                    x: waypoint.x,
                    y: waypoint.y
                },
                distance: totalDistance
            };
        }
    }

    return bestRoute;
}