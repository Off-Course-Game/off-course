
import Phaser from "phaser";

import { loadPlayerAssets } from "../../utils/playerAssets.js";
import { createPlayerAnimations } from "../../systems/playerAnimations.js";
import { createPlayer } from "../../entities/Player.js";
import { createMovementSystem } from "../../systems/movementSystem.js";
import { createCollisionSystem } from "../../systems/collisionSystem.js";
import { createDepthSystem } from "../../systems/depthSystem.js";
import { createInputSystem } from "../../systems/inputSystem.js";

export default class PlayerTestScene extends Phaser.Scene {

    constructor() {
        super("PlayerTestScene");
    }

    preload() {
        if (!this.textures.exists("player-idle") ||
            !this.textures.exists("player-walk") ||
            !this.textures.exists("player-run")) {

            loadPlayerAssets(this);
        }
    }

    create() {

        // World boundaries
        this.physics.world.setBounds(0, 0, 800, 600);

        // Player animations
        createPlayerAnimations(this);

        // Player
        this.player = createPlayer(this, 400, 300, 0.5);

        // Input system
        this.inputSystem = createInputSystem({
            scene: this
        });

        // Movement system
        this.movementSystem = createMovementSystem({
            scene: this,
            player: this.player,
            inputSystem: this.inputSystem,
            walkSpeed: 180,
            runSpeed: 300,
            allowRunning: true
        });

        // Collision system
        this.collisionSystem = createCollisionSystem({
            scene: this,
            player: this.player
        });

        // Depth system
        this.depthSystem = createDepthSystem();

        this.depthSystem.registerDynamic(this.player);

        // Static obstacle
        const obstacle = this.add.rectangle(
            600,
            300,
            100,
            100,
            0x8B4513
        );

        this.physics.add.existing(obstacle, true);

        this.collisionSystem.registerObstacle(obstacle);

        this.depthSystem.registerStatic(obstacle);

        // Overlap target
        const overlapTarget = this.add.rectangle(
            200,
            300,
            50,
            50,
            0x00AA66
        );

        this.physics.add.existing(overlapTarget, true);

        this.depthSystem.registerStatic(overlapTarget, 0);

        const overlapHandle =
            this.collisionSystem.registerOverlap(
                overlapTarget,
                () => {
                    console.log("Overlap detected!");

                    this.collisionSystem.unregisterOverlap(
                        overlapHandle
                    );
                }
            );
        // Temporary pause test
        this.time.delayedCall(5000, () => {
            this.inputSystem.pause();
            this.movementSystem.pause();

            console.log("Paused");
        });

        // Temporary resume test
        this.time.delayedCall(10000, () => {
            this.inputSystem.resume();
            this.movementSystem.resume();

            console.log("Resumed");
        });
        // Interaction input test
        this.inputSystem.onInteractPressed(() => {
            console.log("Interaction key pressed!");
        });

        // Start systems
        this.inputSystem.start();
        this.movementSystem.start();


    }

    update(time, delta) {
        this.movementSystem.update(delta);
        this.depthSystem.update();
    }

    destroySystems() {
        this.inputSystem.destroy();
        this.movementSystem.destroy();
        this.collisionSystem.destroy();
        this.depthSystem.destroy();
    }
}
