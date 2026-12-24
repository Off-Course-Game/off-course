import { eventBus } from "../utils/eventBus.js";

export const COMPASS_HEADING_CHANGED =
    "COMPASS_HEADING_CHANGED";

export const DIRECTION_HEADINGS = Object.freeze({
    N: 0,
    NE: 45,
    E: 90,
    SE: 135,
    S: 180,
    SW: 225,
    W: 270,
    NW: 315
});

export function normalizeHeading(heading) {
    if (!Number.isFinite(heading)) return null;

    return ((heading % 360) + 360) % 360;
}

export function createCompassPublisher(scene) {
    let lastHeading = null;
    let lastPublishedAt = -Infinity;

    return function publishHeading(heading) {
        const normalized = normalizeHeading(heading);
        const now = scene.time.now;

        if (
            normalized === null ||
            normalized === lastHeading ||
            now - lastPublishedAt < 100
        ) {
            return;
        }

        lastHeading = normalized;
        lastPublishedAt = now;

        eventBus.emit(COMPASS_HEADING_CHANGED, {
            levelId: scene.levelId,
            attemptId: scene.attemptId,
            data: {
                heading: normalized
            }
        });
    };
}