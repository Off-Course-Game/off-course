// Visual-only effects. No physics bodies, timers, tweens, or shared event changes.
import { SEA } from "../../config/seaConfig.js";

const FRAMES = 8;
const TAU = Math.PI * 2;
const DEPTH = Object.freeze({ meadow: -9998.45, rock: -9998.4, plant: -9998.3, wave: -9998.2, wake: -9997 });
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const texture = (kind, frame) => `sea-visual-${kind}-${frame}`;

export function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

// Runtime rectangles have top-left coordinates and a custom angle.
// Tiled image objects in SeaDecorArt have center alignment and rotation.
export function decorationPose(o) {
    const isTile = Number.isInteger(o.gid) && o.gid > 0;
    return {
        x: o.x + (isTile ? 0 : o.width / 2),
        y: o.y + (isTile ? 0 : o.height / 2),
        angle: isTile ? (o.rotation ?? 0) : (o.angle ?? o.rotation ?? 0)
    };
}
export const underwaterRockDepth = DEPTH.rock;

export function loadSeaVisualAssets(scene, base) {
    const folder = `${base}sprites/environment/sea/visuals/`;
    scene.load.image("sea-visual-meadow", `${folder}meadow.png`);
    for (let frame = 0; frame < FRAMES; frame++) {
        for (let variant = 1; variant <= 4; variant++) {
            const kind = `plant-${variant}`;
            scene.load.image(texture(kind, frame), `${folder}${kind}-${frame}.png`);
        }
        for (const kind of ["wave", "wake"]) {
            scene.load.image(texture(kind, frame), `${folder}${kind}-${frame}.png`);
        }
    }
}

// Calm, irregular spacing. Fixed seed: layout and phase repeat on every retry.
export function planSurfaceWaves(map) {
    const random = seededRandom(41891);
    const range = (min, max) => min + random() * (max - min);
    const waves = [];
    for (let band = 760; band < map.height - 80; band += 255) {
        const count = 3 + Math.floor(random() * 2);
        for (let i = 0; i < count; i++) {
            const x = range(88, map.width - 88), y = band + range(-95, 95);
            // Keep hazardous vortex silhouettes readable; never alter their bodies.
            if (map.whirlpools.some(w => Math.hypot(x - w.x - w.width / 2, y - w.y - w.height / 2) < w.width / 2 + 95)) continue;
            waves.push({ x, y, width: range(73, 164), angle: range(-.48, .48), phase: range(0, TAU), rate: range(.34, .64), alpha: range(.32, .58) });
        }
    }
    return waves;
}

function cameraBounds(scene, player) {
    const camera = scene.cameras.main;
    const view = camera.worldView;
    // worldView may not be ready at the first pre-start render.
    const width = view?.width > 0 ? view.width : (camera.width || scene.scale.width) / (camera.zoom || 1);
    const height = view?.height > 0 ? view.height : (camera.height || scene.scale.height) / (camera.zoom || 1);
    const x = view?.width > 0 ? view.x : player.x - width / 2;
    const y = view?.height > 0 ? view.y : player.y - height / 2;
    return { left: x - 170, right: x + width + 170, top: y - 170, bottom: y + height + 170 };
}
function near(bounds, x, y) {
    return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
}
function show(record, visible) {
    if (record.image.visible !== visible) record.image.setVisible(visible);
    return visible;
}
function animateFrame(record, frame) {
    if (record.frame === frame) return;
    record.image.setTexture(texture(record.kind, frame));
    record.frame = frame;
}
function frameAt(t, cycles, phase) {
    return ((Math.floor((t * cycles + phase / TAU) * FRAMES) % FRAMES) + FRAMES) % FRAMES;
}

export function createSeaVisuals(scene, map) {
    const random = seededRandom(95162);
    const plants = [], waves = [], wakes = [], meadows = [];
    const owned = [];
    let destroyed = false;
    const make = (x, y, kind, depth) => {
        const image = scene.add.image(x, y, texture(kind, 0));
        owned.push(image);
        image.setDepth(depth).setVisible(false);
        return { image, kind, frame: 0 };
    };
    try {
        const gardens = new Map();
        for (const o of map.underwaterPlants) {
            if (!o.gardenId) continue;
            const { x, y } = decorationPose(o);
            const group = gardens.get(o.gardenId) ?? [];
            group.push({ x, y }); gardens.set(o.gardenId, group);
        }
        for (const group of gardens.values()) {
            const xs = group.map(p => p.x), ys = group.map(p => p.y);
            const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
            const x = (left + right) / 2, y = (top + bottom) / 2;
            const image = scene.add.image(x, y, "sea-visual-meadow");
            owned.push(image);
            image.setDepth(DEPTH.meadow).setDisplaySize(right - left + 170, bottom - top + 140).setAlpha(.85).setVisible(false);
            meadows.push({ image, x, y });
        }
        for (const o of map.underwaterPlants) {
            const { x, y, angle } = decorationPose(o);
            const variant = Number.isInteger(o.variant) && o.variant >= 1 && o.variant <= 4 ? o.variant : 1;
            const record = make(x, y, `plant-${variant}`, DEPTH.plant);
            record.image.setDisplaySize(o.width, o.height).setAngle(angle).setAlpha(clamp(o.alpha ?? .68, 0, 1));
            plants.push({ ...record, x, y, angle, phase: random() * TAU, rate: .18 + random() * .18 });
        }
        for (const wave of planSurfaceWaves(map)) {
            const record = make(wave.x, wave.y, "wave", DEPTH.wave);
            // All eight source frames have identical dimensions.
            record.image.setDisplaySize(wave.width, wave.width * 100 / 192).setRotation(wave.angle);
            waves.push({ ...record, ...wave });
        }
        // One reusable wake per player/neutral ship. No spawning per frame.
        for (let i = 0; i < map.traffic.length + 1; i++) {
            const record = make(0, 0, "wake", DEPTH.wake);
            record.image.setDisplaySize(97, 52);
            wakes.push(record);
        }
    } catch (error) {
        for (const image of owned) image.destroy();
        throw error;
    }

    function renderWake(record, target, heading, speed, t, bounds) {
        if (!show(record, Math.abs(speed) >= 8 && near(bounds, target.x, target.y))) return;
        const movementHeading = speed < 0 ? heading + Math.PI : heading;
        const strength = clamp(Math.abs(speed) / SEA.maxSpeed, 0, 1);
        const offset = 53 + strength * 10;
        record.image.setPosition(target.x - Math.cos(movementHeading) * offset, target.y - Math.sin(movementHeading) * offset);
        // Original rear angle06 points north. Rotate only this visual to actual movement.
        record.image.setRotation(movementHeading + Math.PI / 2)
            .setDisplaySize(85 + strength * 30, 48 + strength * 15)
            .setAlpha(.18 + .72 * strength);
        animateFrame(record, frameAt(t, .92 + strength * .35, 0));
    }
    function render(player, heading, speed, t, traffic) {
        if (destroyed) return;
        const bounds = cameraBounds(scene, player);
        // The caller passes state.time (seconds of RUNNING gameplay), not wall clock.
        // No independent animation clock: pause and terminal states freeze every effect.
        for (const meadow of meadows) show(meadow, near(bounds, meadow.x, meadow.y));
        for (const plant of plants) {
            if (!show(plant, near(bounds, plant.x, plant.y))) continue;
            animateFrame(plant, frameAt(t, plant.rate, plant.phase));
            plant.image.setAngle(plant.angle + Math.sin(t * .8 + plant.phase) * 2.6);
        }
        for (const wave of waves) {
            if (!show(wave, near(bounds, wave.x, wave.y))) continue;
            const phase = t * wave.rate * TAU + wave.phase;
            const swell = (.5 + .5 * Math.sin(phase)) ** 1.5;
            wave.image.setPosition(wave.x + Math.cos(phase * .5) * 13, wave.y + Math.sin(phase) * 6)
                .setRotation(wave.angle + Math.sin(phase) * .055)
                .setAlpha(wave.alpha * (.18 + .82 * swell));
            animateFrame(wave, frameAt(t, wave.rate, wave.phase));
        }
        renderWake(wakes[0], player, heading, speed, t, bounds);
        for (let i = 0; i < traffic.length; i++) {
            const entry = traffic[i], target = entry.vessel.bodyObject;
            const velocity = target.body.velocity;
            renderWake(wakes[i + 1], target, entry.heading, Math.hypot(velocity.x, velocity.y), t, bounds);
        }
    }
    function destroy() {
        if (destroyed) return;
        destroyed = true;
        for (const image of owned) image.destroy();
        owned.length = plants.length = waves.length = wakes.length = meadows.length = 0;
    }
    return { render, destroy };
}
