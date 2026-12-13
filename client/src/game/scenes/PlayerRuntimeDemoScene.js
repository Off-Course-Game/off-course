
import { BaseScene } from "./BaseScene.js";
import { loadPlayerAssets } from "../utils/playerAssets.js";
import { createPlayerRuntime } from "../systems/playerRuntime.js";
import Phaser from "phaser";
import { createInteractionSystem } from "../systems/interactionSystem.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

/**
 * Integration demo for A03 (BaseScene),
 * A04 (PlayerRuntime) and B02 (InteractionSystem).
 */
export class PlayerRuntimeDemoScene extends BaseScene {

    constructor(sceneKey = "TownScene") {
        super(sceneKey);
        this.playerRuntime = null;
        this.interactionSystem = null;
        this.statusText = null;
        this.interactionPrompt = null;
    }

    /**
     * Load player sprite atlases.
     */
    preload() {
        loadPlayerAssets(this);
    }

    /**
     * Initialize the level and its gameplay objects.
     */
    create() {
        const width = this.scale.width;
        const height = this.scale.height;

        // World boundaries
        this.physics.world.setBounds(
            0, 0, width, height
        );

        // Demo instructions
        this.add.text(24, 20, "PLAYER RUNTIME DEMO", {
            fontSize: "22px",
            color: "#ffffff"
        });

        this.add.text(
            24,
            52,
            "Collect gold automatically. Press E on blue.",
            {
                fontSize: "14px",
                color: "#ffffff"
            }
        );

        this.statusText = this.add.text(
            24,
            78,
            "Status: Ready",
            {
                fontSize: "14px",
                color: "#f1c40f"
            }
        );

        // Temporary interaction prompt for integration testing.
        this.interactionPrompt = this.add.text(
            24,
            104,
            "",
            {
                fontSize: "16px",
                color: "#3498db"
            }
        );

        // Create the complete player runtime (A04).
        this.playerRuntime = createPlayerRuntime({
            scene: this,
            x: width / 2,
            y: height / 2,
            scale: 0.5,
            movementConfig: {
                walkSpeed: 180,
                runSpeed: 300,
                allowRunning: true
            }
        });

        // Register runtime cleanup with BaseScene (A03).
        this.registerCleanup(() => {
            this.playerRuntime?.destroy();
            this.playerRuntime = null;
        });

        // Create the shared interaction system (B02).
        this.interactionSystem = createInteractionSystem({
            scene: this,
            player: this.playerRuntime.player,
            inputSystem: this.playerRuntime,
            collisionSystem: this.playerRuntime,

            emitInteractionAvailable: (payload) => {
                this.emitGameEvent(
                    GAME_EVENTS.INTERACTION_AVAILABLE,
                    payload
                );

                console.log(
                    "Interaction availability:",
                    payload
                );

                if (this.interactionPrompt?.active) {
                    this.interactionPrompt.setText(
                        payload.available
                            ? (payload.prompt ?? "")
                            : ""
                    );
                }
            }
        });

        // Connect InteractionSystem to the scene lifecycle.
        const interactionSystem = this.interactionSystem;

        const handlePause = () => interactionSystem.pause();
        const handleResume = () => interactionSystem.resume();

        this.events.on(
            Phaser.Scenes.Events.PAUSE,
            handlePause
        );

        this.events.on(
            Phaser.Scenes.Events.RESUME,
            handleResume
        );

        this.registerCleanup(() => {
            this.events.off(
                Phaser.Scenes.Events.PAUSE,
                handlePause
            );

            this.events.off(
                Phaser.Scenes.Events.RESUME,
                handleResume
            );

            this.interactionSystem = null;
        });

        // Create static obstacles.
        this.createObstacle(
            width * 0.7,
            height * 0.5,
            110,
            45
        );

        this.createObstacle(
            width * 0.35,
            height * 0.75,
            90,
            45
        );

        // Create an automatic collectible.
        this.createCollectible(
            width * 0.25,
            height * 0.4
        );

        // Create a manual interaction target.
        this.createManualInteraction(
            width * 0.75,
            height * 0.75
        );

        // Notify GameController that the scene is ready.
        this.markReady();
    }

    /**
     * Create an obstacle using the shared collision system.
     */
    createObstacle(x, y, obstacleWidth, obstacleHeight) {
        const obstacle = this.add.rectangle(
            x,
            y,
            obstacleWidth,
            obstacleHeight,
            0x795548
        );

        obstacle.setDepth(y + obstacleHeight / 2);

        this.physics.add.existing(obstacle, true);

        this.playerRuntime.registerObstacle(obstacle);
    }

    /**
     * Create an AUTO interaction using B02.
     */
    createCollectible(x, y) {
        const collectible = this.add.circle(
            x,
            y,
            18,
            0xf1c40f
        );

        collectible.setDepth(y + 18);

        this.physics.add.existing(collectible, true);

        this.interactionSystem.register({
            id: "demo-collectible",
            target: collectible,
            mode: "AUTO",
            isAvailable: () => true,

            onInteract: () => {
                collectible.destroy();

                this.statusText.setText(
                    "Status: Collectible collected!"
                );
            }
        });
    }

    /**
     * Create a MANUAL interaction using B02.
     */
    createManualInteraction(x, y) {
        const target = this.add.circle(
            x,
            y,
            22,
            0x3498db
        );

        target.setDepth(y + 22);

        this.physics.add.existing(target, true);

        this.interactionSystem.register({
            id: "demo-manual",
            target,
            mode: "MANUAL",
            prompt: "Press E to interact",
            isAvailable: () => true,

            onInteract: () => {
                target.destroy();

                this.statusText.setText(
                    "Status: Manual interaction completed!"
                );
            }
        });
    }

    /**
     * Called by BaseScene.startLevel().
     */
    onLevelStart() {
        this.playerRuntime?.start();
        this.interactionSystem?.start();

        this.statusText?.setText(
            "Status: Running"
        );
    }

    /**
     * Update player movement, depth and interactions.
     */
    update(time, delta) {
        this.playerRuntime?.update(delta);
        this.interactionSystem?.update(delta);
    }
}
