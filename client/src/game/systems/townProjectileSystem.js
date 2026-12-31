
/**
 * Shared projectile system.
 *
 * Handles projectile movement, collisions,
 * expiration and resource cleanup.
 *
 * Gameplay effects belong to the owning scene.
 */
export function createProjectileSystem({ scene }) {
    if (!scene?.physics?.add) {
        throw new TypeError(
            "ProjectileSystem requires a physics-enabled scene"
        );
    }

    const projectiles = new Set();

    let started = false;
    let paused = false;
    let destroyed = false;

    function isRunning() {
        return started && !paused && !destroyed;
    }

    function isPositiveNumber(value) {
        return Number.isFinite(value) && value > 0;
    }

    function validateConfig(config) {
        if (!config || typeof config !== "object") {
            throw new TypeError(
                "Projectile configuration is required"
            );
        }

        const {
            x,
            y,
            direction,
            textureKey,
            speed,
            maxDistance,
            lifetimeMs,
            displaySize = 16,
            bodySize = 12,
            targets = [],
            obstacles = [],
            onHit
        } = config;

        if (!Number.isFinite(x) ||
            !Number.isFinite(y)) {
            throw new TypeError(
                "Invalid projectile position"
            );
        }

        if (
            !Number.isFinite(direction?.x) ||
            !Number.isFinite(direction?.y) ||
            Math.hypot(direction.x, direction.y) === 0
        ) {
            throw new TypeError(
                "Invalid projectile direction"
            );
        }

        if (
            typeof textureKey !== "string" ||
            !scene.textures.exists(textureKey)
        ) {
            throw new TypeError(
                "Invalid projectile texture"
            );
        }

        if (
            !isPositiveNumber(speed) ||
            !isPositiveNumber(maxDistance) ||
            !isPositiveNumber(lifetimeMs) ||
            !isPositiveNumber(displaySize) ||
            !isPositiveNumber(bodySize)
        ) {
            throw new RangeError(
                "Invalid projectile dimensions or limits"
            );
        }

        if (
            !Array.isArray(targets) ||
            !Array.isArray(obstacles)
        ) {
            throw new TypeError(
                "Invalid projectile collision targets"
            );
        }

        if (
            onHit !== undefined &&
            typeof onHit !== "function"
        ) {
            throw new TypeError(
                "onHit must be a function"
            );
        }
    }

    function removeProjectile(projectile) {
        // Remove ownership first to prevent duplicate hits.
        if (!projectiles.delete(projectile)) {
            return false;
        }

        projectile.resolved = true;

        if (projectile.sprite.body) {
            projectile.sprite.body.enable = false;
            projectile.sprite.setVelocity(0, 0);
        }

        for (const handle of projectile.handles) {
            handle.destroy();
        }

        projectile.handles.length = 0;

        if (projectile.sprite.scene) {
            projectile.sprite.destroy();
        }

        return true;
    }

    function resolveHit(projectile, target) {
        if (
            !isRunning() ||
            projectile.resolved ||
            !projectiles.has(projectile)
        ) {
            return;
        }

        const position = {
            x: projectile.sprite.x,
            y: projectile.sprite.y
        };

        const onHit = projectile.onHit;

        // Cleanup before notifying scene gameplay logic.
        removeProjectile(projectile);

        onHit?.({
            target,
            position
        });
    }

    function spawn(config) {
        if (!isRunning()) {
            return null;
        }

        validateConfig(config);

        const {
            x,
            y,
            textureKey,
            direction,
            speed,
            maxDistance,
            lifetimeMs,
            displaySize = 16,
            bodySize = 12,
            targets = [],
            obstacles = [],
            onHit
        } = config;

        const magnitude = Math.hypot(
            direction.x,
            direction.y
        );

        const velocity = {
            x: direction.x / magnitude * speed,
            y: direction.y / magnitude * speed
        };

        const sprite = scene.physics.add.image(
            x,
            y,
            textureKey
        );

        const projectile = {
            sprite,
            velocity,
            startX: x,
            startY: y,
            maxDistance,
            lifetimeMs,
            elapsedMs: 0,
            resolved: false,
            handles: [],
            onHit
        };

        projectiles.add(projectile);

        try {
            sprite.setDisplaySize(
                displaySize,
                displaySize
            );

            sprite.body.setAllowGravity(false);

            // Arcade body dimensions use local texture units.
            sprite.body.setSize(
                bodySize / Math.abs(sprite.scaleX),
                bodySize / Math.abs(sprite.scaleY),
                true
            );

            sprite.setDepth(y + 1);
            sprite.setVelocity(velocity.x, velocity.y);

            // Register blockers before damage targets.
            for (const obstacle of new Set(obstacles)) {
                if (!obstacle?.body) continue;

                const handle = scene.physics.add.overlap(
                    sprite,
                    obstacle,
                    () => {
                        if (isRunning()) {
                            removeProjectile(projectile);
                        }
                    }
                );

                projectile.handles.push(handle);
            }

            for (const target of new Set(targets)) {
                if (!target?.body) continue;

                const handle = scene.physics.add.overlap(
                    sprite,
                    target,
                    () => resolveHit(
                        projectile,
                        target
                    )
                );

                projectile.handles.push(handle);
            }

            return sprite;
        } catch (error) {
            removeProjectile(projectile);
            throw error;
        }
    }

    function start() {
        if (destroyed || started) return false;

        started = true;
        paused = false;

        return true;
    }

    function update(deltaMs) {
        if (
            !isRunning() ||
            !Number.isFinite(deltaMs) ||
            deltaMs <= 0
        ) {
            return;
        }

        const bounds = scene.physics.world.bounds;

        for (const projectile of projectiles) {
            const { sprite } = projectile;

            if (!sprite.body || !sprite.active) {
                removeProjectile(projectile);
                continue;
            }

            projectile.elapsedMs += deltaMs;

            const distance = Math.hypot(
                sprite.x - projectile.startX,
                sprite.y - projectile.startY
            );

            const expired =
                projectile.elapsedMs >=
                projectile.lifetimeMs;

            const outOfRange =
                distance >= projectile.maxDistance;

            const outsideWorld =
                !bounds.contains(sprite.x, sprite.y);

            if (
                expired ||
                outOfRange ||
                outsideWorld
            ) {
                removeProjectile(projectile);
                continue;
            }

            sprite.setDepth(sprite.y + 1);
        }
    }

    function pause() {
        if (!isRunning()) return false;

        paused = true;

        for (const projectile of projectiles) {
            if (projectile.sprite.body) {
                projectile.sprite.setVelocity(0, 0);
            }
        }

        return true;
    }

    function resume() {
        if (
            destroyed ||
            !started ||
            !paused
        ) {
            return false;
        }

        paused = false;

        for (const projectile of projectiles) {
            if (projectile.sprite.body) {
                projectile.sprite.setVelocity(
                    projectile.velocity.x,
                    projectile.velocity.y
                );
            }
        }

        return true;
    }

    function destroy() {
        if (destroyed) return false;

        destroyed = true;
        started = false;
        paused = false;

        for (const projectile of [...projectiles]) {
            removeProjectile(projectile);
        }

        return true;
    }

    function getActiveCount() {
        return projectiles.size;
    }

    return {
        spawn,
        start,
        update,
        pause,
        resume,
        destroy,
        getActiveCount
    };
}
