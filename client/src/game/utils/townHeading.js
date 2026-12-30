/**
 * Calculate a compass heading between two world positions.
 *
 * 0 = North, 90 = East, 180 = South, 270 = West.
 * Returns null when positions are invalid or identical.
 */
export function calculateTownHeading(from, to) {
    if (
        !Number.isFinite(from?.x) ||
        !Number.isFinite(from?.y) ||
        !Number.isFinite(to?.x) ||
        !Number.isFinite(to?.y)
    ) {
        return null;
    }

    const dx = to.x - from.x;
    const dy = to.y - from.y;

    if (dx === 0 && dy === 0) {
        return null;
    }

    const degrees =
        Math.atan2(dx, -dy) * (180 / Math.PI);

    return (degrees + 360) % 360;
}