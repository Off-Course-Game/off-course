
export function createMovementSystem({ player, inputSystem, walkSpeed, runSpeed = walkSpeed, allowRunning = false
}) {
    let active = false;

    let lastDirection = "S";
    const DIRECTION_CHANGE_DELAY = 100;

    let pendingDirection = null;
    let pendingDirectionTime = 0;

    function getDirection(x, y) {
        const vertical = y < 0 ? "N" : y > 0 ? "S" : "";
        const horizontal = x < 0 ? "W" : x > 0 ? "E" : "";

        return vertical + horizontal;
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

            if (pendingDirectionTime >= DIRECTION_CHANGE_DELAY) {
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

        player.play(`player-idle-${lastDirection}`, false);
    }


    function pause() {
        active = false;

        // The physics body may already be removed during scene shutdown.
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

        let { x, y } = inputSystem.getMovementInput();

        const running =
            allowRunning && inputSystem.isRunPressed();

        const length = Math.hypot(x, y);

        if (length > 0) {
            updateDirection(getDirection(x, y), deltaMs);

            x /= length;
            y /= length;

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

        const speed = running ? runSpeed : walkSpeed;

        player.setVelocity(x * speed, y * speed);
    }

    function reset() {
        pause();

        lastDirection = "S";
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
        destroy
    };
}
