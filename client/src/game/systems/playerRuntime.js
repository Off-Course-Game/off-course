
import { createPlayer } from "../entities/Player.js";
import { createInputSystem } from "./inputSystem.js";
import { createMovementSystem } from "./movementSystem.js";
import { createPlayerAnimations } from "./playerAnimations.js";
import { createCollisionSystem } from "./collisionSystem.js";
import { createDepthSystem } from "./depthSystem.js";
import Phaser from "phaser";

export function createPlayerRuntime({
    scene,
    x,
    y,
    scale = 1,
    movementConfig
}) {
    if (!scene || !movementConfig) {
        throw new TypeError(
            "PlayerRuntime requires a scene and movement configuration"
        );
    }

    // Create player animations
    createPlayerAnimations(scene);

    // Create player
    const player = createPlayer(scene, x, y, scale);

    // Create player systems
    const inputSystem = createInputSystem({ scene });

    const movementSystem = createMovementSystem({
        ...movementConfig,
        player,
        inputSystem
    });

    const collisionSystem = createCollisionSystem({
        scene,
        player
    });

    const depthSystem = createDepthSystem();

    depthSystem.registerDynamic(player);

    let started = false;
    let paused = false;
    let destroyed = false;

    function start() {
        if (destroyed || started) return false;

        inputSystem.start();
        movementSystem.start();

        started = true;
        paused = false;

        return true;
    }

    function pause() {
        if (destroyed || !started || paused) return false;

        inputSystem.pause();
        movementSystem.pause();

        paused = true;

        return true;
    }

    function resume() {
        if (destroyed || !started || !paused) return false;

        inputSystem.resume();
        movementSystem.resume();

        paused = false;

        return true;
    }

    function handleScenePause() {
        pause();
    }

    function handleSceneResume() {
        resume();
    }

    scene.events.on(
        Phaser.Scenes.Events.PAUSE,
        handleScenePause
    );

    scene.events.on(
        Phaser.Scenes.Events.RESUME,
        handleSceneResume
    );

    function update(deltaMs) {
        if (destroyed || !started || paused) return false;

        movementSystem.update(deltaMs);
        depthSystem.update();

        return true;
    }

    function destroy() {
        if (destroyed) return false;

        destroyed = true;

        scene.events.off(
            Phaser.Scenes.Events.PAUSE,
            handleScenePause
        );

        scene.events.off(
            Phaser.Scenes.Events.RESUME,
            handleSceneResume
        );

        inputSystem.pause();
        movementSystem.destroy();
        inputSystem.destroy();
        collisionSystem.destroy();
        depthSystem.destroy();

        player.destroy();

        return true;
    }

    return {
        player,

        getMovementDirection: () =>
            movementSystem.getMovementDirection(),

        onInteractPressed: (...args) =>
            inputSystem.onInteractPressed(...args),

        registerObstacle: (...args) =>
            collisionSystem.registerObstacle(...args),

        unregisterObstacle: (...args) =>
            collisionSystem.unregisterObstacle(...args),

        registerOverlap: (...args) =>
            collisionSystem.registerOverlap(...args),

        unregisterOverlap: (...args) =>
            collisionSystem.unregisterOverlap(...args),

        spawnPlayer: (...args) =>
            collisionSystem.spawnPlayer(...args),
        start,
        pause,
        resume,
        update,
        destroy
    };
}
