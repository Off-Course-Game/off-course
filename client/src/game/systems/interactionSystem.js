const INTERACTION_MODES = Object.freeze({
    AUTO: "AUTO",
    MANUAL: "MANUAL"
});

function isFinitePoint(point) {
    return Boolean(
        point &&
        Number.isFinite(point.x) &&
        Number.isFinite(point.y)
    );
}

/**
 * Returns the object's Arcade Physics body center when available.
 * The position is used only to choose between multiple objects that are
 * already physically overlapping; it is never used to decide eligibility.
 */
function getWorldPosition(object) {
    if (object?.active === false || object?.body?.enable === false) {
        return null;
    }

    const bodyCenter = object?.body?.center;

    if (isFinitePoint(bodyCenter)) {
        return { x: bodyCenter.x, y: bodyCenter.y };
    }

    if (isFinitePoint(object)) {
        return { x: object.x, y: object.y };
    }

    return null;
}

function getDistance(first, second) {
    return Math.hypot(first.x - second.x, first.y - second.y);
}

function getTargetDestroySubscription(target, onDestroy) {
    if (
        typeof target?.once !== "function" ||
        (typeof target?.off !== "function" &&
            typeof target?.removeListener !== "function")
    ) {
        return null;
    }

    target.once("destroy", onDestroy);

    return () => {
        if (typeof target.off === "function") {
            target.off("destroy", onDestroy);
        } else {
            target.removeListener("destroy", onDestroy);
        }
    };
}

function throwCleanupErrors(errors, message) {
    if (errors.length === 1) {
        throw errors[0];
    }

    if (errors.length > 1) {
        throw new AggregateError(errors, message);
    }
}

/**
 * Creates the shared interaction system.
 *
 * AUTO:
 *   Activates from the overlap callback registered through CollisionSystem.
 *
 * MANUAL:
 *   Becomes available only while the player's Arcade Physics body physically
 *   overlaps the target's Arcade Physics body. The interaction is activated
 *   only by a fresh E press while that overlap still exists.
 *
 * MANUAL availability is checked with scene.physics.world.overlap(player,
 * target). No distance/radius check is used for eligibility.
 *
 * emitInteractionAvailable is an adapter supplied by the owning BaseScene:
 *   payload => scene.emitGameEvent(GAME_EVENTS.INTERACTION_AVAILABLE, payload)
 *
 * This keeps B02 independent from the Event Bus implementation while
 * publishing the A02 event payload through A03's shared wrapper.
 */
export function createInteractionSystem({
    scene,
    player,
    inputSystem,
    collisionSystem,
    emitInteractionAvailable
}) {
    if (!scene || !player) {
        throw new Error("InteractionSystem requires a scene and a player.");
    }

    if (typeof scene.registerCleanup !== "function") {
        throw new Error(
            "InteractionSystem requires the shared BaseScene registerCleanup method."
        );
    }

    if (
        emitInteractionAvailable !== undefined &&
        typeof emitInteractionAvailable !== "function"
    ) {
        throw new Error("emitInteractionAvailable must be a function.");
    }

    const interactions = new Map();

    let isStarted = false;
    let isPaused = false;
    let isDestroyed = false;
    let currentTargetId = null;
    let unsubscribeInput = null;
    let unregisterSceneCleanup = null;

    function publishAvailability(interaction, available) {
        if (typeof emitInteractionAvailable !== "function") {
            throw new Error(
                "MANUAL interactions require emitInteractionAvailable."
            );
        }

        emitInteractionAvailable({
            interactionId: interaction.id,
            available,
            prompt: available ? interaction.prompt : null
        });
    }

    /**
     * The caller-provided predicate must be synchronous, inexpensive, and
     * side-effect-free. It may be evaluated on each update while a MANUAL
     * target overlaps, and again immediately before activation.
     */
    function isInteractionAvailable(interaction) {
        if (
            interaction.consumed ||
            interaction.isExecuting ||
            interaction.target?.active === false ||
            interaction.target?.body?.enable === false
        ) {
            return false;
        }

        // The A02 contract defines isAvailable as a boolean. Treat every
        // value other than true as unavailable rather than relying on truthiness.
        return interaction.isAvailable() === true;
    }

    function isManualOverlapping(interaction) {
        const target = interaction.target;
        const world = scene.physics?.world;

        if (
            player?.active === false ||
            !player?.body ||
            player.body.enable === false ||
            target?.active === false ||
            !target?.body ||
            target.body.enable === false ||
            typeof world?.overlap !== "function"
        ) {
            return false;
        }

        // Phaser Arcade Physics performs the actual body-vs-body overlap test.
        // The method is called with its World context because Phaser uses `this`.
        return world.overlap.call(world, player, target) === true;
    }

    function getManualSelectionDistance(interaction) {
        const playerPosition = getWorldPosition(player);
        const targetPosition = getWorldPosition(interaction.target);

        // Missing coordinates do not make a physically overlapping target
        // unavailable. They only leave registration order as the tie-break.
        if (!playerPosition || !targetPosition) {
            return Infinity;
        }

        return getDistance(playerPosition, targetPosition);
    }

    function findCurrentTarget() {
        if (player?.active === false || !player?.body || player.body.enable === false) {
            return null;
        }

        let closestInteraction = null;
        let closestDistance = Infinity;

        // Map preserves registration order. Among physically overlapping,
        // available targets, choose the closest body center. Equal distances
        // (or missing positions) are resolved by registration order.
        for (const interaction of interactions.values()) {
            if (interaction.mode !== INTERACTION_MODES.MANUAL) {
                continue;
            }

            // Check the physics overlap first so availability predicates are
            // not evaluated for distant MANUAL targets on every update.
            if (!isManualOverlapping(interaction)) {
                continue;
            }

            if (!isInteractionAvailable(interaction)) {
                continue;
            }

            const distance = getManualSelectionDistance(interaction);

            if (!closestInteraction || distance < closestDistance) {
                closestDistance = distance;
                closestInteraction = interaction;
            }
        }

        return closestInteraction;
    }

    function setCurrentTarget(nextInteraction) {
        const nextId = nextInteraction?.id ?? null;

        if (nextId === currentTargetId) {
            return;
        }

        if (currentTargetId !== null) {
            const previousInteraction = interactions.get(currentTargetId);

            // Clear internal state before publishing. If an event listener
            // throws, the system must not keep reporting a stale target.
            currentTargetId = null;

            if (previousInteraction) {
                publishAvailability(previousInteraction, false);
            }
        }

        if (nextInteraction) {
            // Set before publishing to keep synchronous listeners/re-entrant
            // calls consistent. Roll back if publishing fails so a later
            // update can retry the availability event.
            currentTargetId = nextInteraction.id;

            try {
                publishAvailability(nextInteraction, true);
            } catch (error) {
                currentTargetId = null;
                throw error;
            }
        }
    }

    function refreshCurrentTarget() {
        if (isDestroyed || !isStarted || isPaused) {
            setCurrentTarget(null);
            return null;
        }

        const nextInteraction = findCurrentTarget();
        setCurrentTarget(nextInteraction);
        return nextInteraction;
    }

    function hasManualInteractions() {
        for (const interaction of interactions.values()) {
            if (interaction.mode === INTERACTION_MODES.MANUAL) {
                return true;
            }
        }

        return false;
    }

    function removeInputSubscription() {
        if (typeof unsubscribeInput !== "function") {
            unsubscribeInput = null;
            return;
        }

        const unsubscribe = unsubscribeInput;
        unsubscribeInput = null;
        unsubscribe();
    }

    function ensureInputSubscription() {
        if (!isStarted || isPaused || isDestroyed || !hasManualInteractions()) {
            if (!hasManualInteractions()) {
                removeInputSubscription();
            }
            return;
        }

        if (unsubscribeInput) {
            return;
        }

        if (typeof inputSystem?.onInteractPressed !== "function") {
            throw new Error(
                "MANUAL interactions require inputSystem.onInteractPressed."
            );
        }

        const unsubscribe = inputSystem.onInteractPressed(handleInteractPressed);

        if (typeof unsubscribe !== "function") {
            throw new Error(
                "inputSystem.onInteractPressed must return an unsubscribe function."
            );
        }

        unsubscribeInput = unsubscribe;
    }

    function executeInteraction(interaction) {
        if (
            isDestroyed ||
            !isStarted ||
            isPaused ||
            !interactions.has(interaction.id) ||
            !isInteractionAvailable(interaction)
        ) {
            return false;
        }

        // Re-check the physical overlap at activation time. This prevents a
        // stale prompt or a delayed key event from activating an object after
        // the player has already moved away.
        if (
            interaction.mode === INTERACTION_MODES.MANUAL &&
            !isManualOverlapping(interaction)
        ) {
            refreshCurrentTarget();
            return false;
        }

        // Lock before invoking scene code to prevent re-entrant activation.
        // Mark as consumed only after the callback completes successfully.
        interaction.isExecuting = true;

        try {
            interaction.onInteract();
            interaction.consumed = true;
        } finally {
            interaction.isExecuting = false;
        }

        refreshCurrentTarget();
        return true;
    }

    function handleOverlap(id) {
        if (isDestroyed || !isStarted || isPaused) {
            return;
        }

        const interaction = interactions.get(id);

        if (
            !interaction ||
            interaction.mode !== INTERACTION_MODES.AUTO ||
            interaction.consumed ||
            interaction.isExecuting
        ) {
            return;
        }

        // Keep the overlap registration so reset(id)/reset() can re-arm this
        // interaction without creating a new CollisionSystem registration.
        // A consumed interaction is therefore a cheap no-op until reset or
        // unregister/destroy.
        executeInteraction(interaction);
    }

    function handleInteractPressed() {
        if (isDestroyed || !isStarted || isPaused) {
            return;
        }

        // Recalculate at key-down time. Only a currently overlapping MANUAL
        // target can be activated by E.
        const interaction = findCurrentTarget();
        setCurrentTarget(interaction);

        if (interaction) {
            executeInteraction(interaction);
        }
    }

    function validateConfig(config) {
        if (!config || typeof config !== "object" || Array.isArray(config)) {
            throw new Error("Interaction configuration must be an object.");
        }

        const {
            id,
            target,
            mode,
            range,
            prompt,
            isAvailable,
            onInteract
        } = config;

        if (typeof id !== "string" || id.trim() === "") {
            throw new Error("Interaction id must be a non-empty string.");
        }

        if (!target || typeof target !== "object") {
            throw new Error(`Interaction "${id}" requires a Phaser target object.`);
        }

        if (
            mode !== INTERACTION_MODES.AUTO &&
            mode !== INTERACTION_MODES.MANUAL
        ) {
            throw new Error(`Interaction "${id}" has an invalid mode.`);
        }

        if (
            typeof isAvailable !== "function" ||
            typeof onInteract !== "function"
        ) {
            throw new Error(
                `Interaction "${id}" requires isAvailable and onInteract functions.`
            );
        }

        if (
            prompt !== undefined &&
            prompt !== null &&
            typeof prompt !== "string"
        ) {
            throw new Error(`Interaction "${id}" has an invalid prompt.`);
        }

        if (mode === INTERACTION_MODES.MANUAL) {
            if (typeof emitInteractionAvailable !== "function") {
                throw new Error(
                    "MANUAL interactions require emitInteractionAvailable."
                );
            }

            if (typeof inputSystem?.onInteractPressed !== "function") {
                throw new Error(
                    "MANUAL interactions require inputSystem.onInteractPressed."
                );
            }

            if (typeof scene.physics?.world?.overlap !== "function") {
                throw new Error(
                    "MANUAL interactions require scene.physics.world.overlap."
                );
            }

            if (!player.body || typeof player.body !== "object") {
                throw new Error(
                    "MANUAL interactions require a physics-enabled player."
                );
            }

            if (!target.body || typeof target.body !== "object") {
                throw new Error(
                    `MANUAL interaction "${id}" requires a physics-enabled target.`
                );
            }

            // Backward compatibility only: older callers may still pass range.
            // It is validated but deliberately does not affect MANUAL eligibility.
            if (
                range !== undefined &&
                (typeof range !== "number" || !Number.isFinite(range) || range < 0)
            ) {
                throw new Error(
                    `MANUAL interaction "${id}" has an invalid legacy range.`
                );
            }
        }

        if (
            mode === INTERACTION_MODES.AUTO &&
            (
                typeof collisionSystem?.registerOverlap !== "function" ||
                typeof collisionSystem?.unregisterOverlap !== "function"
            )
        ) {
            throw new Error(
                "AUTO interactions require collisionSystem.registerOverlap and unregisterOverlap."
            );
        }
    }

    function register(config) {
        if (isDestroyed) {
            throw new Error("Cannot register interactions after destroy.");
        }

        validateConfig(config);

        const { id, target, mode, prompt, isAvailable, onInteract } = config;

        if (interactions.has(id)) {
            throw new Error(`Interaction "${id}" is already registered.`);
        }

        const interaction = {
            id,
            target,
            mode,
            prompt: prompt ?? null,
            isAvailable,
            onInteract,
            consumed: false,
            isExecuting: false,
            overlapHandle: null,
            removeTargetDestroyListener: null
        };

        interactions.set(id, interaction);

        try {
            interaction.removeTargetDestroyListener = getTargetDestroySubscription(
                target,
                () => unregister(id)
            );

            if (mode === INTERACTION_MODES.AUTO) {
                const handle = collisionSystem.registerOverlap(
                    target,
                    () => handleOverlap(id)
                );

                if (handle === null || handle === undefined) {
                    throw new Error(
                        `collisionSystem.registerOverlap did not return a handle for "${id}".`
                    );
                }

                interaction.overlapHandle = handle;
            }

            if (isStarted && mode === INTERACTION_MODES.MANUAL) {
                ensureInputSubscription();
                refreshCurrentTarget();
            }
        } catch (error) {
            interactions.delete(id);

            try {
                interaction.removeTargetDestroyListener?.();
            } catch {
                // Preserve the original registration error.
            }

            if (interaction.overlapHandle !== null) {
                try {
                    collisionSystem.unregisterOverlap(interaction.overlapHandle);
                } catch {
                    // Preserve the original registration error.
                }
            }

            if (!hasManualInteractions()) {
                try {
                    removeInputSubscription();
                } catch {
                    // Preserve the original registration error.
                }
            }

            throw error;
        }

        return id;
    }

    function unregister(id) {
        const interaction = interactions.get(id);

        if (!interaction) {
            return false;
        }

        const cleanupErrors = [];

        if (currentTargetId === id) {
            try {
                setCurrentTarget(null);
            } catch (error) {
                cleanupErrors.push(error);
                currentTargetId = null;
            }
        }

        interactions.delete(id);

        try {
            interaction.removeTargetDestroyListener?.();
        } catch (error) {
            cleanupErrors.push(error);
        }

        if (interaction.overlapHandle !== null) {
            try {
                collisionSystem.unregisterOverlap(interaction.overlapHandle);
            } catch (error) {
                cleanupErrors.push(error);
            }
        }

        try {
            ensureInputSubscription();
        } catch (error) {
            cleanupErrors.push(error);
        }

        if (isStarted && !isPaused && !isDestroyed) {
            try {
                refreshCurrentTarget();
            } catch (error) {
                cleanupErrors.push(error);
            }
        }

        throwCleanupErrors(cleanupErrors, `Failed to unregister interaction "${id}".`);
        return true;
    }

    function start() {
        if (isDestroyed || isStarted) {
            return;
        }

        isStarted = true;
        isPaused = false;

        try {
            ensureInputSubscription();
            refreshCurrentTarget();
        } catch (error) {
            isStarted = false;
            currentTargetId = null;

            try {
                removeInputSubscription();
            } catch {
                // Preserve the original start error.
            }

            throw error;
        }
    }

    /**
     * Refreshes spatial availability. deltaMs is accepted for consistency
     * with the shared game-system lifecycle, but this system has no
     * time-dependent state and intentionally does not use it.
     */
    function update(_deltaMs) {
        void _deltaMs;

        if (isDestroyed || !isStarted || isPaused) {
            return currentTargetId;
        }

        return refreshCurrentTarget()?.id ?? null;
    }
    
    function pause() {
        if (!isStarted || isDestroyed || isPaused) {
            return;
        }

        isPaused = true;
        setCurrentTarget(null);
    }

    function resume() {
        if (!isStarted || isDestroyed || !isPaused) {
            return;
        }

        isPaused = false;
        ensureInputSubscription();
        refreshCurrentTarget();
    }

    /**
     * Re-arms one interaction or all registered interactions.
     * Use this only when the level design intentionally permits another use.
     */
    function reset(id) {
        if (isDestroyed) {
            return false;
        }

        if (id !== undefined) {
            const interaction = interactions.get(id);

            if (!interaction) {
                return false;
            }

            interaction.consumed = false;
        } else {
            for (const interaction of interactions.values()) {
                interaction.consumed = false;
            }
        }

        if (isStarted && !isPaused) {
            refreshCurrentTarget();
        }

        return true;
    }

    function destroy() {
        if (isDestroyed) {
            return;
        }

        const cleanupErrors = [];
        const previousTarget = currentTargetId === null
            ? null
            : interactions.get(currentTargetId);

        // Mark destroyed before notifying listeners so re-entrant destroy calls
        // cannot start a second cleanup pass.
        isDestroyed = true;
        isStarted = false;
        isPaused = false;
        currentTargetId = null;

        if (previousTarget) {
            try {
                publishAvailability(previousTarget, false);
            } catch (error) {
                cleanupErrors.push(error);
            }
        }

        try {
            removeInputSubscription();
        } catch (error) {
            cleanupErrors.push(error);
        }

        for (const interaction of interactions.values()) {
            try {
                interaction.removeTargetDestroyListener?.();
            } catch (error) {
                cleanupErrors.push(error);
            }

            if (interaction.overlapHandle !== null) {
                try {
                    collisionSystem.unregisterOverlap(interaction.overlapHandle);
                } catch (error) {
                    cleanupErrors.push(error);
                }
            }
        }

        interactions.clear();

        try {
            unregisterSceneCleanup?.();
        } catch (error) {
            cleanupErrors.push(error);
        }

        unregisterSceneCleanup = null;
        throwCleanupErrors(cleanupErrors, "InteractionSystem cleanup failed.");
    }

    const system = {
        register,
        unregister,
        start,
        update,
        pause,
        resume,
        reset,
        destroy,
        getCurrentTarget() {
            return currentTargetId;
        }
    };

    const cleanupDisposer = scene.registerCleanup(destroy);
    if (typeof cleanupDisposer === "function") {
        unregisterSceneCleanup = cleanupDisposer;
    }

    return system;
}
