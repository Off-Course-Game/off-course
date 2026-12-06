
export function createMovementSystem({ scene, player, walkSpeed }) {

    const keys = scene.input.keyboard.addKeys({
        up: "UP",
        down: "DOWN",
        left: "LEFT",
        right: "RIGHT"
    }, false);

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
        player.play(`player-idle-${lastDirection}`, true);
    }

    function pause() {
        active = false;
        player.setVelocity(0, 0);
    }

    function update(deltaMs) {
        if (!active) {
            return;
        }

        let x = Number(keys.right.isDown) -
            Number(keys.left.isDown);

        let y = Number(keys.down.isDown) -
            Number(keys.up.isDown);

        const length = Math.hypot(x, y);

        if (length > 0) {

            updateDirection(getDirection(x, y), deltaMs);

            x /= length;
            y /= length;

            player.play(`player-walk-${lastDirection}`, true);

        } else {

            pendingDirection = null;
            pendingDirectionTime = 0;

            player.play(`player-idle-${lastDirection}`, true);
        }

        player.setVelocity(
            x * walkSpeed,
            y * walkSpeed
        );
    }

    return {
        start,
        pause,
        update
    };
}
