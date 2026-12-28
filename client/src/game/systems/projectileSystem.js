// REVIEW CANDIDATE for A06/C06. Swept segment collision prevents tunneling.
export function segmentHit(x, y, dx, dy, box) {
    let enter = 0, exit = 1;
    for (const [origin, direction, lo, hi] of [[x, dx, box.left, box.right], [y, dy, box.top, box.bottom]]) {
        if (Math.abs(direction) < 1e-9) { if (origin < lo || origin > hi) return null; continue; }
        let a = (lo - origin) / direction, b = (hi - origin) / direction;
        if (a > b) [a, b] = [b, a];
        enter = Math.max(enter, a); exit = Math.min(exit, b);
        if (enter > exit) return null;
    }
    return enter;
}
export function createProjectileSystem({ scene }) {
    const active = new Set();
    let paused = false, destroyed = false;
    function remove(p) { if (active.delete(p)) p.visual.destroy(); }
    function spawn(config) {
        if (destroyed || paused) return null;
        const { x, y, direction, speed, maxDistance, lifetimeMs, targets, onHit } = config;
        const length = Math.hypot(direction?.x, direction?.y);
        if (![x,y,speed,maxDistance,lifetimeMs,length].every(Number.isFinite) || speed <= 0 || maxDistance <= 0 || lifetimeMs <= 0 || length <= 0 || typeof onHit !== "function" || !(Array.isArray(targets) || typeof targets === "function")) throw new TypeError("Invalid projectile config");
        const visual = config.textureKey ? scene.add.image(x, y, config.textureKey) : scene.add.circle(x, y, 5, 0x28262a).setStrokeStyle(1, 0xe0d7b9);
        visual.setDepth(85000);
        const p = { x, y, vx: direction.x / length * speed, vy: direction.y / length * speed, speed, remaining: maxDistance, life: lifetimeMs / 1000, targets, onHit, visual, radius: config.radius ?? 5 };
        active.add(p); return visual;
    }
    function update(dt) {
        if (paused || destroyed || !Number.isFinite(dt) || dt <= 0) return;
        for (const p of [...active]) {
            if (!active.has(p)) continue;
            const step = Math.min(dt, p.life, p.remaining / p.speed);
            const dx = p.vx * step, dy = p.vy * step;
            let first = null;
            for (const target of typeof p.targets === "function" ? p.targets() : p.targets) {
                const b = target?.body;
                if (!b || target.active === false || b.enable === false) continue;
                const t = segmentHit(p.x, p.y, dx, dy, { left: b.left - p.radius, right: b.right + p.radius, top: b.top - p.radius, bottom: b.bottom + p.radius });
                if (t !== null && (!first || t < first.t)) first = { target, t };
            }
            if (first) {
                const point = { x: p.x + dx * first.t, y: p.y + dy * first.t };
                remove(p); p.onHit({ target: first.target, ...point }); continue;
            }
            p.x += dx; p.y += dy; p.remaining -= p.speed * step; p.life -= step;
            p.visual.setPosition(p.x, p.y);
            const bounds = scene.physics.world.bounds;
            if (p.remaining <= 1e-6 || p.life <= 1e-6 || p.x < bounds.x || p.x > bounds.right || p.y < bounds.y || p.y > bounds.bottom) remove(p);
        }
    }
    function destroy() { destroyed = true; for (const p of [...active]) remove(p); }
    return { spawn, update, destroy, pause: () => { paused = true; }, resume: () => { paused = false; } };
}
