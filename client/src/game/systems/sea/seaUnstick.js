// Turning changes the hull box, and Arcade ignores deep overlaps with static bodies, so a ship
// rotating against a rock could slide straight through it. This pushes the hull back out.
const EDGE = 0.5;

function overlaps(x, y, halfW, halfH, box) {
    return x + halfW > box.left + EDGE && x - halfW < box.right - EDGE &&
        y + halfH > box.top + EDGE && y - halfH < box.bottom - EDGE;
}

/** Returns the nearest free centre for the hull, or null when it is not inside any solid. */
export function pushOutOfSolids(hull, solids, world) {
    const halfW = hull.width / 2, halfH = hull.height / 2;
    let { x, y } = hull, moved = false;
    for (let pass = 0; pass < 4; pass++) {
        const box = solids.find(solid => overlaps(x, y, halfW, halfH, solid));
        if (!box) break;
        const exits = [
            { x: box.left - halfW, y }, { x: box.right + halfW, y },
            { x, y: box.top - halfH }, { x, y: box.bottom + halfH },
        ].filter(e => e.x - halfW >= 0 && e.x + halfW <= world.width && e.y - halfH >= 0 && e.y + halfH <= world.height)
            .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
        if (!exits.length) break;
        ({ x, y } = exits[0]);
        moved = true;
    }
    return moved ? { x, y } : null;
}
