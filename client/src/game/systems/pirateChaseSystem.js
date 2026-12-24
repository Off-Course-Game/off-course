
const DIRECTIONS = [
    "E", "SE", "S", "SW",
    "W", "NW", "N", "NE"
];

const ARRIVAL_DISTANCE = 2;
const STUCK_TIMEOUT = 600;
const MIN_MOVEMENT = 0.5;

const NAVIGATION_RETRY_MS = 250;
const MAX_NAVIGATION_RETRIES = 5;

export function createPirateChaseSystem({
    pirate,
    player,
    navigation,
    escapeRoute,
    speed = 220,
    separationDistance = 65,
    getNearbyPirates = () => []
}) {
    if (
        !Array.isArray(escapeRoute) ||
        escapeRoute.length === 0
    ) {
        throw new Error(
            "Pirate escape route is missing"
        );
    }

    let active = false;
    let destroyed = false;
    let escaped = false;

    let routeIndex = 0;

    let path = [];
    let waypointIndex = 0;

    let lastDirection = "S";

    let stuckTime = 0;
    let lastPosition = null;
    let lastSafePosition = null;

    let navigationFailed = false;
    let navigationRetryTime = 0;
    let navigationRetryCount = 0;

    let slowdownRemainingMs = 0;
    let speedMultiplier = 1;

    function getPosition() {
        return {
            x: pirate.x,
            y: pirate.y
        };
    }

    function getDirection(dx, dy) {
        const angle = Math.atan2(dy, dx);

        const index =
            (Math.round(angle / (Math.PI / 4)) + 8) % 8;

        return DIRECTIONS[index];
    }

    function stopVelocity() {
        if (!pirate.body) return;

        pirate.setVelocity(0, 0);
    }

    function stopMovement() {
        if (!pirate.body) return;

        stopVelocity();

        pirate.play(
            `pirate-idle-${lastDirection}`,
            true
        );
    }

    function resetMovementTracking() {
        stuckTime = 0;
        lastPosition = getPosition();
    }

    function ensureSafePosition() {
        const position = getPosition();

        const isSafe = navigation.isSafePosition(
            position.x,
            position.y
        );

        const isSafeSegment =
            !lastSafePosition ||
            navigation.isSegmentWalkable(
                lastSafePosition,
                position
            );

        if (isSafe && isSafeSegment) {
            lastSafePosition = position;
            return true;
        }

        stopMovement();

        if (
            !lastSafePosition ||
            !pirate.body ||
            !navigation.isSafePosition(
                lastSafePosition.x,
                lastSafePosition.y
            )
        ) {
            return false;
        }

        pirate.body.reset(
            lastSafePosition.x,
            lastSafePosition.y
        );

        pirate.setDepth(pirate.y);

        resetMovementTracking();

        if (import.meta.env.DEV) {
            console.warn(
                "Pirate recovered to safe position",
                {
                    routeIndex,
                    unsafePosition: position,
                    restoredPosition: lastSafePosition
                }
            );
        }

        return true;
    }

    function calculatePath() {
        const target = escapeRoute[routeIndex];

        if (!target) {
            path = [];
            return false;
        }

        const from = getPosition();

        if (
            navigation.isSegmentWalkable(
                from,
                target
            )
        ) {
            path = [{ ...target }];
        } else {
            path = navigation.findPath(
                from,
                target
            );

            const lastPoint = path.at(-1);

            if (
                !lastPoint ||
                !navigation.isSegmentWalkable(
                    lastPoint,
                    target
                )
            ) {
                path = [];
                return false;
            }

            path.push({ ...target });
        }

        waypointIndex = 0;

        return path.length > 0;
    }

    function preparePath() {
        stopVelocity();

        if (
            ensureSafePosition() &&
            calculatePath()
        ) {
            navigationFailed = false;
            navigationRetryTime = 0;

            resetMovementTracking();

            return true;
        }

        navigationFailed = true;
        navigationRetryTime = 0;

        stopMovement();

        console.warn(
            "Pirate escape route is unreachable",
            {
                routeIndex,
                position: getPosition(),
                target: escapeRoute[routeIndex],
                retryCount: navigationRetryCount,
                currentPositionSafe:
                    navigation.isSafePosition(
                        pirate.x,
                        pirate.y
                    )
            }
        );

        return false;
    }

    function retryNavigation(deltaMs) {
        if (
            navigationRetryCount >=
            MAX_NAVIGATION_RETRIES
        ) {
            return;
        }

        navigationRetryTime += deltaMs;

        if (
            navigationRetryTime <
            NAVIGATION_RETRY_MS
        ) {
            return;
        }

        navigationRetryTime = 0;
        navigationRetryCount++;

        preparePath();
    }

    function start() {
        if (destroyed || escaped) return;

        active = true;

        navigationRetryCount = 0;

        pirate.anims.resume();

        resetMovementTracking();
        preparePath();
    }

    function pause() {
        active = false;

        stopMovement();

        pirate.anims?.pause();
    }

    function resume() {
        if (destroyed || escaped) return;

        active = true;

        navigationRetryCount = 0;

        pirate.anims.resume();

        resetMovementTracking();
        preparePath();
    }

    function applySlowdown(multiplier, durationMs) {
        if (!active || destroyed || escaped) {
            return false;
        }

        if (
            !Number.isFinite(multiplier) ||
            multiplier <= 0 ||
            multiplier > 1 ||
            !Number.isFinite(durationMs) ||
            durationMs <= 0
        ) {
            return false;
        }

        speedMultiplier = multiplier;
        slowdownRemainingMs = durationMs;

        return true;
    }

    function updateSlowdown(deltaMs) {
        if (slowdownRemainingMs <= 0) return;

        slowdownRemainingMs = Math.max(
            0,
            slowdownRemainingMs - deltaMs
        );

        if (slowdownRemainingMs === 0) {
            speedMultiplier = 1;
        }
    }


    function getSeparationMultiplier(directionX, directionY) {
        let multiplier = 1;

        for (const other of getNearbyPirates()) {
            if (
                !other?.active ||
                other === pirate
            ) {
                continue;
            }

            const dx = other.x - pirate.x;
            const dy = other.y - pirate.y;

            const distance = Math.hypot(dx, dy);

            if (
                distance === 0 ||
                distance >= separationDistance
            ) {
                continue;
            }

            const forwardDistance =
                dx * directionX +
                dy * directionY;

            // Only slow down for pirates ahead.
            if (forwardDistance <= 0) {
                continue;
            }

            const lateralDistance = Math.abs(
                dx * directionY -
                dy * directionX
            );

            // Pirates in adjacent lanes can keep running.
            if (lateralDistance >= 35) {
                continue;
            }

            const factor = Math.max(
                0.2,
                distance / separationDistance
            );

            multiplier = Math.min(
                multiplier,
                factor
            );
        }

        return multiplier;
    }


    function update(deltaMs) {
        if (!active || destroyed || escaped) {
            return;
        }

        if (
            !pirate.body ||
            !Number.isFinite(deltaMs) ||
            deltaMs <= 0
        ) {
            return;
        }

        updateSlowdown(deltaMs);

        if (navigationFailed) {
            retryNavigation(deltaMs);
            return;
        }

        const positionBeforeCheck = getPosition();

        if (!ensureSafePosition()) {
            preparePath();
            return;
        }

        const position = getPosition();

        if (
            position.x !== positionBeforeCheck.x ||
            position.y !== positionBeforeCheck.y
        ) {
            preparePath();
            return;
        }

        pirate.setDepth(pirate.y);

        // Advance through navigation waypoints.
        while (waypointIndex < path.length) {
            const point = path[waypointIndex];

            const distance = Math.hypot(
                point.x - pirate.x,
                point.y - pirate.y
            );

            if (distance > ARRIVAL_DISTANCE) {
                break;
            }

            stopVelocity();

            waypointIndex++;
        }

        // Advance to the next route checkpoint.
        if (waypointIndex >= path.length) {
            stopVelocity();

            routeIndex++;

            if (routeIndex >= escapeRoute.length) {
                escaped = true;
                active = false;

                stopMovement();

                return;
            }

            preparePath();

            return;
        }

        // Detect lack of movement.
        if (lastPosition) {
            const movement = Math.hypot(
                position.x - lastPosition.x,
                position.y - lastPosition.y
            );

            if (movement < MIN_MOVEMENT) {
                stuckTime += deltaMs;
            } else {
                stuckTime = 0;
                navigationRetryCount = 0;
            }
        }

        lastPosition = position;

        if (stuckTime >= STUCK_TIMEOUT) {
            stopMovement();

            preparePath();

            return;
        }

        const waypoint = path[waypointIndex];

        const dx = waypoint.x - pirate.x;
        const dy = waypoint.y - pirate.y;

        const distance = Math.hypot(dx, dy);

        if (distance <= ARRIVAL_DISTANCE) {
            stopVelocity();
            return;
        }

        if (
            !navigation.isSegmentWalkable(
                position,
                waypoint
            )
        ) {
            stopMovement();
            preparePath();

            return;
        }

        // Use a conservative movement step.
        const stepSeconds = Math.max(
            deltaMs,
            1000 / 30
        ) / 1000;

        const separationMultiplier =
            getSeparationMultiplier(
                dx / distance,
                dy / distance
            );

        const movementSpeed = Math.min(
            speed * speedMultiplier * separationMultiplier,
            distance / stepSeconds
        );

        lastDirection = getDirection(dx, dy);

        pirate.play(
            `pirate-run-${lastDirection}`,
            true
        );

        pirate.setVelocity(
            dx / distance * movementSpeed,
            dy / distance * movementSpeed
        );
    }

    function getDistanceToPlayer() {
        return Math.hypot(
            player.x - pirate.x,
            player.y - pirate.y
        );
    }

    function getPath() {
        return path
            .slice(waypointIndex)
            .map(point => ({ ...point }));
    }

    function hasEscaped() {
        return escaped;
    }

    function destroy() {
        if (destroyed) return;

        destroyed = true;
        active = false;

        slowdownRemainingMs = 0;
        speedMultiplier = 1;

        navigationRetryTime = 0;
        navigationRetryCount = 0;

        path = [];
        waypointIndex = 0;

        lastPosition = null;
        lastSafePosition = null;

        stopVelocity();
    }

    return {
        start,
        pause,
        resume,
        update,
        destroy,
        getDistanceToPlayer,
        getPath,
        hasEscaped,
        applySlowdown
    };
}
