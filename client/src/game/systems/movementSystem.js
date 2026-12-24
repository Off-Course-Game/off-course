
export function createMovementSystem({
    player,
    inputSystem,
    walkSpeed,
    runSpeed = walkSpeed,
    allowRunning = false,
    movementMode = "cartesian",
    isometricRatio = 0.5
}) {
    if (
        movementMode !== "cartesian" &&
        movementMode !== "isometric"
    ) {
        throw new TypeError("Invalid movement mode");
    }

    if (
        !Number.isFinite(isometricRatio) ||
        isometricRatio <= 0
    ) {
        throw new RangeError("Invalid isometric ratio");
    }

    let active = false;

    let lastDirection = "S";

    let lastMovementDirection = {
        x: 0,
        y: 1
    };

    const DIRECTION_CHANGE_DELAY = 100;

    let pendingDirection = null;
    let pendingDirectionTime = 0;

    function transformMovement(x, y) {
        if (movementMode === "isometric") {
            return {
                x: x - y,
                y: (x + y) * isometricRatio
            };
        }

        return { x, y };
    }

    function getDirection(x, y) {
        const vertical =
            y < 0 ? "N" : y > 0 ? "S" : "";

        const horizontal =
            x < 0 ? "W" : x > 0 ? "E" : "";

        return vertical + horizontal;
    }

    function getMovementDirection() {
        return { ...lastMovementDirection };
    }

    function updateDirection(direction, deltaMs) {
        if (
            lastDirection.length === 2 &&
            direction.length === 1 &&
            lastDirection.includes(direction)
        ) {
            if (pendingDirection !== direction) {
                pendingDirection = direction;
                pendingDirectionTime = 0;
            } else {
                pendingDirectionTime += deltaMs;
            }

            if (
                pendingDirectionTime >=
                DIRECTION_CHANGE_DELAY
            ) {
                lastDirection = direction;
                pendingDirection = null;
                pendingDirectionTime = 0;
            }
        } else {
            lastDirection = direction;
            pendingDirection = null;
            pendingDirectionTime = 0;
        }
    }

    function start() {
        active = true;

        player.anims.resume();

        player.play(
            `player-idle-${lastDirection}`,
            false
        );
    }

    function pause() {
        active = false;

        if (player.body) {
            player.setVelocity(0, 0);
        }

        player.anims?.pause();

        pendingDirection = null;
        pendingDirectionTime = 0;
    }

    function resume() {
        active = true;

        player.anims.resume();
    }

    function update(deltaMs) {
        if (!active) return;

        const input = inputSystem.getMovementInput();

        let { x, y } = transformMovement(
            input.x,
            input.y
        );

        const running =
            allowRunning && inputSystem.isRunPressed();

        const length = Math.hypot(x, y);

        if (length > 0) {
            updateDirection(
                getDirection(x, y),
                deltaMs
            );

            x /= length;
            y /= length;

            lastMovementDirection = { x, y };

            const action = running ? "run" : "walk";

            player.play(
                `player-${action}-${lastDirection}`,
                true
            );
        } else {
            pendingDirection = null;
            pendingDirectionTime = 0;

            player.play(
                `player-idle-${lastDirection}`,
                true
            );
        }

        const speed = running
            ? runSpeed
            : walkSpeed;

        player.setVelocity(
            x * speed,
            y * speed
        );
    }

    function reset() {
        pause();

        lastDirection = "S";

        lastMovementDirection = {
            x: 0,
            y: 1
        };
    }

    function destroy() {
        pause();
    }

    return {
        start,
        pause,
        resume,
        reset,
        update,
        destroy,
        getMovementDirection
    };
}
