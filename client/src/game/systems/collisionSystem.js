
export function createCollisionSystem({ scene, player }) {

    const obstacles = new Set();
    const overlaps = new Set();

    function registerObstacle(obstacle) {
        const handle = scene.physics.add.collider(
            player,
            obstacle
        );

        obstacles.add(handle);

        return handle;
    }

    function unregisterObstacle(handle) {
        if (obstacles.delete(handle)) {
            handle.destroy();
        }
    }

    function registerOverlap(target, callback) {
        const handle = scene.physics.add.overlap(
            player,
            target,
            callback
        );

        overlaps.add(handle);

        return handle;
    }

    function unregisterOverlap(handle) {
        if (overlaps.delete(handle)) {
            handle.destroy();
        }
    }
    function spawnPlayer(x, y) {
        player.body.reset(x, y);
    }

    function destroy() {
        for (const handle of obstacles) {
            unregisterObstacle(handle);
        }

        for (const handle of overlaps) {
            unregisterOverlap(handle);
        }
    }
    return {
        registerObstacle,
        unregisterObstacle,
        registerOverlap,
        unregisterOverlap,
        spawnPlayer,
        destroy
    };
}
