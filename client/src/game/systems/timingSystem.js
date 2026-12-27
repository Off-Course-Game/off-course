// REVIEW CANDIDATE for B01: confirm public interface before merging.
export function createTimingSystem() {
    let challenge = null;
    let phase = 0;
    let hits = 0;
    let paused = false;
    function start(config) {
        const { speed, targetStart, targetEnd, requiredHits, onAttempt, onComplete } = config;
        if (!Number.isFinite(speed) || speed <= 0 || !Number.isFinite(targetStart) || !Number.isFinite(targetEnd) || targetStart < 0 || targetEnd > 1 || targetStart >= targetEnd || !Number.isInteger(requiredHits) || requiredHits < 1 || typeof onAttempt !== "function" || typeof onComplete !== "function") throw new TypeError("Invalid timing challenge");
        if (challenge) return false;
        challenge = { ...config }; phase = 0; hits = 0; paused = false; return true;
    }
    function update(dt) { if (challenge && !paused) phase = (phase + dt * challenge.speed) % 2; }
    function getState() {
        if (!challenge) return null;
        return { position: phase <= 1 ? phase : 2 - phase, targetStart: challenge.targetStart, targetEnd: challenge.targetEnd, hits, requiredHits: challenge.requiredHits };
    }
    function attempt() {
        if (!challenge || paused) return null;
        const c = challenge;
        const { position } = getState();
        const success = position >= c.targetStart && position <= c.targetEnd;
        const center = (c.targetStart + c.targetEnd) / 2;
        const accuracy = success ? Math.max(0, 1 - Math.abs(position - center) / ((c.targetEnd - c.targetStart) / 2)) : 0;
        const result = { position, success, accuracy };
        if (success) hits++;
        const complete = hits >= c.requiredHits;
        if (complete) challenge = null;
        c.onAttempt(result);
        if (complete) c.onComplete(result);
        return result;
    }
    function reset() { challenge = null; phase = 0; hits = 0; paused = false; }
    return { start, update, attempt, getState, reset, pause: () => { paused = true; }, resume: () => { paused = false; }, destroy: reset };
}
