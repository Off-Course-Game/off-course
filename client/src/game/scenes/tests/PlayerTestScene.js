
import Phaser from "phaser";
import { loadPlayerAssets } from "../../utils/playerAssets.js";
import { createPlayerAnimations } from "../../systems/playerAnimations.js";
import { createPlayer } from "../../entities/Player.js";
import { createMovementSystem } from "../../systems/movementSystem.js";
import { createCollisionSystem } from "../../systems/collisionSystem.js";

export default class PlayerTestScene extends Phaser.Scene {

    constructor() {
        super("PlayerTestScene");
    }

    preload() {
        loadPlayerAssets(this);
    }

    create() {
        // World boundaries
        this.physics.world.setBounds(0, 0, 800, 600);

        // Player animations
        createPlayerAnimations(this);

        // Player
        this.player = createPlayer(this, 400, 300);

        // Movement system
        this.movementSystem = createMovementSystem({
            scene: this,
            player: this.player,
            walkSpeed: 180
        });

        // Collision system
        this.collisionSystem = createCollisionSystem({
            scene: this,
            player: this.player
        });

        // Test obstacle
        const obstacle = this.add.rectangle(
            600,
            300,
            100,
            100,
            0x8B4513
        );

        this.physics.add.existing(obstacle, true);
        obstacle.setDepth(obstacle.body.bottom);
        const obstacleHandle =
            this.collisionSystem.registerObstacle(obstacle);
        const overlapTarget = this.add.rectangle(
            200,
            300,
            50,
            50,
            0x00AA66
        );

        this.physics.add.existing(overlapTarget, true);

        const overlapHandle = this.collisionSystem.registerOverlap(
            overlapTarget,
            () => {
                console.log("Overlap detected!");

                this.collisionSystem.unregisterOverlap(overlapHandle);
            }
        );

        // Start movement
        this.movementSystem.start();

    }

    update(time, delta) {
        this.movementSystem.update(delta);

        this.player.setDepth(this.player.body.bottom);
    }
}
