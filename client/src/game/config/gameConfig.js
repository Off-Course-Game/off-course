import Phaser from "phaser";

/**
 * Creates the shared Phaser configuration.
 *
 * @param {HTMLElement} parent - The game host container.
 * @param {Array} scenes - The scenes registered for this game.
 */
export function createGameConfig(parent, scenes) {
    return {
        type: Phaser.AUTO,
        parent,

        width: 960,
        height: 540,

        backgroundColor: "#1b2838",

        scale: {
            mode: Phaser.Scale.RESIZE,
            autoCenter: Phaser.Scale.CENTER_BOTH
        },

        physics: {
            default: "arcade",
            arcade: {
                gravity: {
                    x: 0,
                    y: 0
                },
                debug: false
            }
        },

        scene: scenes
    };
}