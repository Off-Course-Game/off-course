import { pushOutOfSolids } from "./seaUnstick.js";
import { createHarborChallenge } from "./seaHarborChallenge.js";
import { SEA } from "../../config/seaConfig.js";
import { createSeaShip } from "../../entities/SeaShip.js";
import { clamp, trafficPose, wrapAngle } from "./seaRules.js";
import { createSeaVisuals, decorationPose, loadSeaVisualAssets, underwaterRockDepth } from "./seaVisuals.js";
import { createSeaFish, loadSeaFishAssets } from "./seaFish.js";
import { loadSeaArt } from "./seaArt.js";
import { createSeaVortices, loadSeaVortexAssets } from "./seaVortex.js";
import { bridgeGeometry, createSeaHarbor, isDamagingObstacle } from "./seaHarbor.js";
const base = `${import.meta.env?.BASE_URL ?? "/"}assets/`;
export function loadSeaWorld(scene) {
    // The same JSON supplies actual rendered tile layers and Tiled object metadata.
    scene.load.tilemapTiledJSON(SEA.mapKey, `${base}maps/sea/sea.json`);
    scene.load.image("sea-terrain-v3", `${base}tilesets/sea/sea-terrain.png`);
    loadSeaVortexAssets(scene, base);
    for (let i = 1; i <= 10; i++) scene.load.image(`sea-rock-${i}`, `${base}sprites/environment/sea/art/rock-${i}.png`);
    for (let i = 1; i <= 4; i++) scene.load.image(`sea-shrub-${i}`, `${base}sprites/environment/sea/shrub-${i}.png`);
    loadSeaVisualAssets(scene, base);
    loadSeaFishAssets(scene, base);
    loadSeaArt(scene, base);
}
export function parseSeaMap(map) {
    if (!map || map.orientation !== "orthogonal") throw new Error("Invalid sea map");
    for (const name of ["Water", "WaterDetails", "Shore"]) {
        const l = map.layers.find(layer => layer.name === name);
        if (!l || l.type !== "tilelayer" || l.data.length !== map.width * map.height) throw new Error(`Invalid tile layer: ${name}`);
    }
    const layer = name => {
        const objects = map.layers.find(l => l.name === name)?.objects;
        if (!Array.isArray(objects) || !objects.length) throw new Error(`Missing map layer: ${name}`);
        return objects.map(o => ({ ...o, ...Object.fromEntries((o.properties ?? []).map(p => [p.name, p.value])) }));
    };
    const points = layer("Points");
    const point = name => { const p = points.find(o => o.name === name); if (!p) throw new Error(`Missing ${name}`); return p; };
    const dock = layer("Docking")[0];
    const underwaterDecor = layer("UnderwaterDecor");
    const regions = layer("Regions").sort((a, b) => a.index - b.index);
    if (regions.length !== 5 || regions.some((r, i) => r.index !== i || (i > 0 && r.y + r.height !== regions[i - 1].y))) throw new Error("Invalid region sequence");
    return {
        width: map.width * map.tilewidth, height: map.height * map.tileheight, regions,
        rocks: layer("Rocks"), traffic: layer("Traffic"), whirlpools: layer("Whirlpools"), land: layer("LandCollision"), harbor: layer("HarborProps"), decor: layer("CoastalDecor"),
        underwaterDecor,
        underwaterPlants: layer("UnderwaterPlants"),
        bridge: bridgeGeometry(layer("Bridge"), map.width * map.tilewidth),
        start: point("start"), goal: point("destination"), enemy: point("enemy"), dock: { ...dock, axis: dock.axis * Math.PI / 180 }
    };
}
export function createSeaWorld(scene, map, collision, depth, { harborChallenge = false } = {}) {
    const tilemap = scene.make.tilemap({ key: SEA.mapKey });
    const tileset = tilemap.addTilesetImage("SeaTerrain", "sea-terrain-v3");
    if (!tileset) throw new Error("SeaTerrain tileset missing");
    const layers = ["Water", "WaterDetails", "Shore"].map((name, i) => {
        const l = tilemap.createLayer(name, tileset, 0, 0);
        if (!l) throw new Error(`Cannot render ${name}`);
        return l.setDepth(-10000 + i);
    });
    // Static, seeded water-depth overlay.
    // No physics or per-frame work.
    const depthTextureKey = "sea-water-depth-overlay-v1";

    const textureDivisor = Math.max(4, Math.ceil(map.height / 3072));
    const waterTexture = scene.textures.createCanvas(
        depthTextureKey,
        Math.ceil(map.width / textureDivisor),
        Math.ceil(map.height / textureDivisor)
    );

    if (!waterTexture) {
        throw new Error("Cannot create sea depth texture");
    }

    const ctx = waterTexture.getContext();

    ctx.scale(
        waterTexture.width / map.width,
        waterTexture.height / map.height
    );

    let seed = 34129;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    const range = (min, max) => min + random() * (max - min);

    function paintPatch(x, y, rx, ry, angle, rgb, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(rx, ry);

        const gradient = ctx.createRadialGradient(
            0, 0, 0, 0, 0, 1
        );

        gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
        gradient.addColorStop(0.35, `rgba(${rgb},${alpha * 0.8})`);
        gradient.addColorStop(0.7, `rgba(${rgb},${alpha * 0.25})`);
        gradient.addColorStop(1, `rgba(${rgb},0)`);

        ctx.fillStyle = gradient;
        ctx.fillRect(-1, -1, 2, 2);

        ctx.restore();
    }

    // Deep-water areas.
    const deepPatchCount = Math.round(9 * map.height / 6656);
    for (let i = 0; i < deepPatchCount; i++) {
        paintPatch(
            range(0, map.width),
            (i + 0.5) * map.height / deepPatchCount,
            range(250, 550),
            range(280, 620),
            range(-1, 1),
            "5,24,48",
            0.32
        );
    }

    // Shallow-water colors.
    const shallowColors = [
        "41,157,148",
        "50,169,167",
        "69,152,119"
    ];

    // Overlapping gradients create irregular natural areas.
    const shallowPatchCount = Math.round(13 * map.height / 6656);
    for (let i = 0; i < shallowPatchCount; i++) {
        const x = range(70, map.width - 70);

        const y =
            (i + 0.5) * map.height / shallowPatchCount +
            range(-150, 150);

        const color = shallowColors[i % shallowColors.length];

        for (let j = 0; j < 3; j++) {
            paintPatch(
                x + range(-140, 140),
                y + range(-160, 160),
                range(180, 380),
                range(220, 440),
                range(-1.4, 1.4),
                color,
                0.34
            );
        }
    }

    waterTexture.refresh();

    const waterDepth = scene.add.image(
        0,
        0,
        depthTextureKey
    )
        .setOrigin(0, 0)
        .setDisplaySize(map.width, map.height)
        .setDepth(-9998.5);

    const details = layers[1];
    const obstacles = [];
    const bridgeObstacles = [];
    const traffic = [];
    const decorations = [];
    const vortices = createSeaVortices(scene, map);
    const weather = scene.add.graphics().setScrollFactor(0).setDepth(90001);
    const harbor = createSeaHarbor(scene, map, map.bridge);
    function register(target, damage, visual = null, nonDamaging = false) {
        const handle = collision.registerObstacle(target);
        const record = { target, damage, visual, handle, nonDamaging };
        (nonDamaging ? bridgeObstacles : obstacles).push(record);
        return record;
    }
    function staticObstacle(o, width = o.width, height = o.height, visual = null, nonDamaging = false) {
        const target = scene.add.rectangle(o.x + o.width / 2, o.y + o.height / 2, width, height, 0xffffff, 0);
        scene.physics.add.existing(target, true);
        if (visual) depth.registerStatic(visual, target.y + height / 2);
        register(target, nonDamaging ? 0 : o.damage, visual, nonDamaging);
    }
    for (const o of map.rocks) {
        const key = `sea-rock-${o.variant}`;
        const source = scene.textures.get(key).getSourceImage();
        const scale = o.width / Math.max(source.width, source.height) * 1.38;
        const visual = scene.add.image(o.x + o.width / 2, o.y + o.height / 2, key).setScale(scale).setOrigin(.5, .69);
        // The body covers the rock at waterline, not its tall visible projection.
        staticObstacle(o, o.width * .72, o.height * .49, visual);
    }
    for (const o of [...map.land, ...map.harbor]) staticObstacle(o);
    // Only the four bridge blockers have solid, non-damaging bodies.
    // The wooden deck is visual and never receives a body.
    for (const o of map.bridge.blockers) staticObstacle(o, o.width, o.height, null, true);
    for (const o of map.decor) {
        const image = scene.add.image(o.x + o.width / 2, o.y + o.height / 2, `sea-shrub-${o.variant}`).setDisplaySize(o.width, o.height * .7);
        depth.registerStatic(image, o.y + o.height); decorations.push(image);
    }
    // Underwater rocks retain authored positions; no physics bodies.
    for (const o of map.underwaterDecor) {
        const { x, y, angle } = decorationPose(o);
        const image = scene.add.image(x, y, `sea-rock-${o.variant}`)
            .setDisplaySize(o.width, o.height)
            .setAlpha(o.alpha)
            .setAngle(angle)
            .setTint(0x729da5);
        depth.registerStatic(image, underwaterRockDepth);
        decorations.push(image);
    }
    const visuals = createSeaVisuals(scene, map);
    const fish = createSeaFish(scene, map);
    const challenge = harborChallenge ? createHarborChallenge(scene, map, collision) : null;
    for (const route of map.traffic) {
        const pose = trafficPose(route, 0);
        const vessel = createSeaShip(scene, pose.x, pose.y, "player", depth);
        vessel.bodyObject.body.setImmovable(true);
        vessel.render(pose.heading, 100);
        // Same licensed ship art; these vessels are peaceful, with no weapons or combat logic.
        vessel.sprite.setTint(0xd7e7e1);
        const record = register(vessel.bodyObject, route.damage);
        traffic.push({ vessel, route, heading: pose.heading, record });
    }
    function regionAt(y) {
        return map.regions.find(r => y >= r.y && y < r.y + r.height) ?? (y < 0 ? map.regions.at(-1) : map.regions[0]);
    }
    function updateTraffic(t, dt) {
        if (dt <= 0) return;
        for (const entry of traffic) {
            const { vessel, route } = entry, target = vessel.bodyObject;
            const pose = trafficPose(route, t + dt);
            const vx = (pose.x - target.x) / dt, vy = (pose.y - target.y) / dt;
            // Avoid large correction velocities after pause or a dropped frame.
            const max = route.speed * 1.4, speed = Math.hypot(vx, vy), factor = speed > max ? max / speed : 1;
            target.body.setVelocity(vx * factor, vy * factor);
            entry.heading = wrapAngle(entry.heading + clamp(wrapAngle(pose.heading - entry.heading), -3.2 * dt, 3.2 * dt));
            vessel.render(entry.heading, 100, 0, t); vessel.sprite.setTint(0xd7e7e1);
        }
    }
    function effects(p) {
        const region = regionAt(p.y);
        let x = 0, y = 0, waterIn = 0, warning = "";
        if (region.index === 2) {
            for (const w of map.whirlpools) {
                const cx = w.x + w.width / 2, cy = w.y + w.height / 2;
                const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy), radius = w.width / 2;
                if (d >= radius) continue;
                const strength = 1 - d / radius;
                x += (dx - dy * .45) / Math.max(d, 1) * SEA.whirlPull * strength;
                y += (dy + dx * .45) / Math.max(d, 1) * SEA.whirlPull * strength;
                waterIn += SEA.whirlWater * (.35 + .65 * strength);
                warning = "Whirlpool — hold R and steer clear";
            }
        }
        // Even at a whirlpool center, bailing is faster than inflow.
        return { x, y, waterIn: Math.min(waterIn, SEA.whirlWater), warning, region };
    }
    function contact(p) {
        const b = p.body;
        if (!(b.blocked.none === false || b.touching.none === false)) return null;
        return obstacles.find(record => {
            if (!isDamagingObstacle(record)) return false;
            const a = record.target.body;
            return b.left <= a.right + 5 && b.right >= a.left - 5 && b.top <= a.bottom + 5 && b.bottom >= a.top - 5;
        }) ?? null;
    }
    function render(p, heading, speed, t, region, playerSprite = null, berthReady = false) {
        details.setAlpha(.55 + .30 * Math.sin(t * 1.4));
        weather.clear();
        vortices.render(p, t);
        harbor.render(p, playerSprite, berthReady);
        visuals.render(p, heading, speed, t, traffic);
        fish.render(p, t);
        if (region.index === 2) {
            weather.lineStyle(1, 0xb5deee, .32);
            for (let i = 0; i < 100; i++) {
                const x = (i * 73 + t * 150) % scene.scale.width, y = (i * 107 + t * 470) % scene.scale.height;
                weather.lineBetween(x, y, x - 10, y + 25);
            }
        }
    }
    function unstick(player) {
        const solids = [...obstacles, ...bridgeObstacles].map(r => r.target)
            .concat(challenge?.solids() ?? [])
            .filter(t => t.body && !t.body.moves)
            .map(t => ({ left: t.body.x, right: t.body.x + t.body.width, top: t.body.y, bottom: t.body.y + t.body.height }));
        const body = player.body;
        const free = pushOutOfSolids({ x: player.x, y: player.y, width: body.width, height: body.height }, solids, map);
        if (!free) return;
        const { x: vx, y: vy } = body.velocity;
        body.reset(free.x, free.y);
        body.setVelocity(vx, vy);
    }
    function stop() { for (const { vessel } of traffic) vessel.bodyObject.body.setVelocity(0, 0); }
    function destroy() {
        challenge?.destroy();
        for (const o of [...obstacles, ...bridgeObstacles]) collision.unregisterObstacle(o.handle);
        for (const o of bridgeObstacles) o.target.destroy();
        bridgeObstacles.length = 0;
        for (const { vessel } of traffic) vessel.destroy();
        for (const o of obstacles) {
            if (traffic.some(entry => entry.record === o)) continue;
            if (o.visual) { depth.unregister(o.visual); o.visual.destroy(); }
            o.target.destroy();
        }
        obstacles.length = 0; traffic.length = 0;
        for (const d of decorations) { depth.unregister(d); d.destroy(); }
        decorations.length = 0;
        vortices.destroy();
        fish.destroy(); visuals.destroy(); weather.destroy(); harbor.destroy();
        waterDepth.destroy();
        scene.textures.remove(depthTextureKey);
        tilemap.destroy();
    }
    return { challenge, obstacles, regionAt, effects, contact, render, updateTraffic, unstick, stop, destroy };
}
