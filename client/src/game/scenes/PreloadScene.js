
import Phaser from "phaser";

/**
 * Loads shared game assets before gameplay begins.
 */
export class PreloadScene extends Phaser.Scene {
    constructor() {
        super({ key: "PreloadScene" });
    }

    preload() {
        // Shared game assets will be registered here.
    }

    create() {
        // Loading is complete. Release this temporary scene.
        this.scene.stop();
    }
}
