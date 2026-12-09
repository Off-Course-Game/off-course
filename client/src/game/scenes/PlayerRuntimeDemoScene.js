
import { BaseScene } from "./BaseScene.js";
import { loadPlayerAssets } from "../utils/playerAssets.js";
import { createPlayerRuntime } from "../systems/playerRuntime.js";

/**
 * Integration demo for A03 (BaseScene)
 * and A04 (PlayerRuntime).
 *
 * This scene demonstrates how future gameplay
 * scenes should initialize and manage the player.
 */
export class PlayerRuntimeDemoScene extends BaseScene {

    constructor() {
        super("TownScene");

        this.playerRuntime = null;
        this.statusText = null;
    }

    /**
     * Load player sprite atlases before creating the player.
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
            "Use arrow keys to move. Collect the gold object.",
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

        // Create the complete player runtime.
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

        // Create a collectible.
        this.createCollectible(
            width * 0.25,
            height * 0.4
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
     * Create a collectible using the shared overlap system.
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

        let collected = false;
        let overlapHandle;

        overlapHandle = this.playerRuntime.registerOverlap(
            collectible,
            () => {
                if (collected) return;

                collected = true;

                this.playerRuntime.unregisterOverlap(
                    overlapHandle
                );

                collectible.destroy();

                this.statusText.setText(
                    "Status: Collectible collected!"
                );
            }
        );
    }

    /**
     * Called by BaseScene.startLevel().
     */
    onLevelStart() {
        this.playerRuntime?.start();

        this.statusText?.setText(
            "Status: Running"
        );
    }

    /**
     * Update player movement and depth sorting.
     */
    update(time, delta) {
        this.playerRuntime?.update(delta);
    }
}
