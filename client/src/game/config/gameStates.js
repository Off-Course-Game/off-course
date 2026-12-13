/**
 * Shared game lifecycle states.
 * Based on the A02 integration contracts.
 */
export const GAME_STATES = Object.freeze({
    LOADING: "LOADING",
    READY: "READY",
    RUNNING: "RUNNING",
    PAUSED: "PAUSED",
    COMPLETED: "COMPLETED",
    FAILED: "FAILED",
    DESTROYED: "DESTROYED"
});