
import Phaser from "phaser";
import { loadPlayerAssets } from "../../utils/playerAssets.js";
import { createPlayerAnimations } from "../../systems/playerAnimations.js";
import { createPlayer } from "../../entities/Player.js";
import { createMovementSystem } from "../../systems/movementSystem.js";

export default class PlayerTestScene extends Phaser.Scene {

    constructor() {
        super("PlayerTestScene");
    }

    preload() {
        loadPlayerAssets(this);
    }

    create() {
        createPlayerAnimations(this);
        const actions = ["idle", "walk", "run"];

        const directions = [
            "N", "NE", "E", "SE",
            "S", "SW", "W", "NW"
        ];

        const results = [];

        for (const action of actions) {
            for (const direction of directions) {

                const key = `player-${action}-${direction}`;

                results.push({
                    action,
                    direction,
                    animationKey: key,
                    exists: this.anims.exists(key)
                });
            }
        }

        console.table(results);
        this.player = createPlayer(this, 400, 300);

        this.movementSystem = createMovementSystem({
            scene: this,
            player: this.player,
            walkSpeed: 180
        });

        this.movementSystem.start();
    }
    update(time, delta) {
        this.movementSystem.update(delta);
    }
}
