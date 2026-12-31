import Phaser from "phaser";

/**
 * Single shared event bus for communication
 * from Phaser to React.
 *
 * Usage:
 * eventBus.emit() - emit a game event.
 * eventBus.on() - subscribe to a game event.
 * eventBus.off() - unsubscribe a specific listener.
 *
 * React-to-Phaser commands are handled by the Game Controller.
 */
export const eventBus = new Phaser.Events.EventEmitter();