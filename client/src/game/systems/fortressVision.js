// Level 4 guard vision (pure math, distances in tiles).
export const VIEW_RANGE = 4.25;
export const VIEW_HALF_ANGLE = 0.61; // radians

/** Distance a ray travels before hitting a box (slab test). */
export function rayDistance(x, y, dx, dy, max, boxes) {
    let best = max;
    for (const b of boxes) {
        const tx1 = (b.x0 - x) / dx, tx2 = (b.x1 - x) / dx;
        const ty1 = (b.y0 - y) / dy, ty2 = (b.y1 - y) / dy;
        const near = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
        const far = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
        if (far >= Math.max(near, 0) && near < best) best = Math.max(near, 0);
    }
    return best;
}

/** guard: {x, y, dx, dy} where (dx, dy) is the normalized facing direction. */
export function canSee(guard, target, blockers) {
    const dx = target.x - guard.x, dy = target.y - guard.y;
    const distance = Math.hypot(dx, dy);
    if (distance > VIEW_RANGE) return false;
    if (distance < 0.001) return true;
    if ((dx * guard.dx + dy * guard.dy) / distance < Math.cos(VIEW_HALF_ANGLE)) return false;
    return rayDistance(guard.x, guard.y, dx / distance, dy / distance, distance, blockers) >= distance;
}
