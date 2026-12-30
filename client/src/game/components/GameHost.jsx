import { useEffect, useRef } from "react";
import { GameController } from "../systems/GameController.js";

// Shared lifecycle coordination across GameHost instances.
let lifecycleQueue = Promise.resolve();
let currentController = null;

/**
 * Serialize initialization and destruction operations.
 */
function enqueueLifecycle(operation) {
    const result = lifecycleQueue.then(operation);

    lifecycleQueue = result.catch(() => {});

    return result;
}

/**
 * React host for the shared Phaser game instance.
 */
export function GameHost({
    scenes,
    levelId,
    onControllerReady,
    className = ""
}) {
    const parentRef = useRef(null);

    useEffect(() => {
        let active = true;
        let controller = null;

        enqueueLifecycle(async () => {
            if (!active) {
                return;
            }

            // Never create another controller while
            // the previous controller still exists.
            if (currentController !== null) {
                throw new Error(
                    "Previous game controller has not been destroyed"
                );
            }

            controller = new GameController({
                parent: parentRef.current,
                scenes,
                displayLevelId: levelId
            });

            currentController = controller;

            await controller.ensureGame();

            if (active) {
                onControllerReady?.(controller);
            }
        }).catch((error) => {
            if (active) {
                console.error(
                    "Failed to initialize game:",
                    error
                );
            }
        });

        return () => {
            active = false;

            enqueueLifecycle(async () => {
                if (
                    !controller ||
                    currentController !== controller
                ) {
                    return;
                }

                const result = await controller.destroyLevel();

                // Preserve ownership if destruction fails.
                if (result?.ok !== true) {
                    throw new Error(
                        `Game destruction failed: ${
                            result?.code ?? "UNKNOWN_ERROR"
                        }`
                    );
                }

                currentController = null;

                onControllerReady?.(null);
            }).catch((error) => {
                console.error(
                    "Failed to destroy game:",
                    error
                );
            });
        };
    }, [scenes, onControllerReady, levelId]);

    return (
        <div
            ref={parentRef}
            className={className}
            id="game-host"
        />
    );
}