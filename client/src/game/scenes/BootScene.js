
import Phaser from "phaser";

/**
 * Initial scene responsible for starting
 * the shared asset loading pipeline.
 */
export class BootScene extends Phaser.Scene {
    constructor() {
        super({ key: "BootScene" });
    }

    create() {
        this.scene.start("PreloadScene");
    }
}
