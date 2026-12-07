
import { useEffect, useRef } from "react";
import { GameController } from "../systems/GameController.js";

/**
 * React host for the shared Phaser game instance.
 */
export function GameHost({
    scenes,
    onControllerReady,
    className = ""
}) {
    const parentRef = useRef(null);
    const controllerRef = useRef(null);
    const teardownPromiseRef = useRef(Promise.resolve());


    useEffect(() => {
        let active = true;
        let controller = null;
        let initializationPromise = null;

        const initialize = async () => {
            // Wait for the previous controller to finish cleanup.
            await teardownPromiseRef.current;

            if (!active) {
                return;
            }

            controller = new GameController({
                parent: parentRef.current,
                scenes
            });

            controllerRef.current = controller;

            initializationPromise = controller.ensureGame();

            await initializationPromise;

            if (active) {
                onControllerReady?.(controller);
            }
        };

        initialize().catch((error) => {
            if (active) {
                console.error("Failed to initialize game:", error);
            }
        });

        return () => {
            active = false;

            if (!controller) {
                return;
            }

            const currentController = controller;

            teardownPromiseRef.current = (async () => {
                // Do not destroy Phaser while initialization is pending.
                try {
                    await initializationPromise;
                } catch {
                    // Initialization may fail during teardown.
                }

                await currentController.destroyLevel();

                if (controllerRef.current === currentController) {
                    controllerRef.current = null;
                    onControllerReady?.(null);
                }
            })();
        };
    }, [scenes, onControllerReady]);


    return (
        <div
            ref={parentRef}
            className={className}
            id="game-host"
        />
    );
}
