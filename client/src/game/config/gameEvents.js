/**
 * Shared game events emitted from Phaser to React.
 * Based on the A02 integration contracts.
 */
export const GAME_EVENTS = Object.freeze({
    // Level lifecycle events
    LEVEL_READY: "LEVEL_READY",
    LEVEL_LOAD_FAILED: "LEVEL_LOAD_FAILED",
    LEVEL_DESTROYED: "LEVEL_DESTROYED",
    LEVEL_STARTED: "LEVEL_STARTED",

    // Gameplay and HUD events
    METRIC_CHANGED: "METRIC_CHANGED",
    OBJECTIVE_CHANGED: "OBJECTIVE_CHANGED",
    INTERACTION_AVAILABLE: "INTERACTION_AVAILABLE",
    FAULT_CREATED: "FAULT_CREATED",
    FAULT_RESOLVED: "FAULT_RESOLVED",
    SHIP_READY: "SHIP_READY",
    TIMER_UPDATED: "TIMER_UPDATED",

    // Level result events
    LEVEL_COMPLETED: "LEVEL_COMPLETED",
    LEVEL_FAILED: "LEVEL_FAILED",

    // Pause and resume events
    GAME_PAUSED: "GAME_PAUSED",
    GAME_RESUMED: "GAME_RESUMED"
});