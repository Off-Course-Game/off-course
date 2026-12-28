// Drawing only: hazards, explosions, storm darkness, banners and the route strip. No physics, timers or events.
import { UPGRADE as U } from "../../config/seaUpgradeConfig.js";
import { SEA } from "../../config/seaConfig.js";
import { WAVE_SOURCE } from "./seaHazards.js";
import { wrapAngle } from "./seaRules.js";
import { loopFrame } from "./seaArt.js";

const VIGNETTE = "sea3-storm-vignette";
const TAU = Math.PI * 2;

function createVignette(scene) {
    if (scene.textures.exists(VIGNETTE)) return true;
    const texture = scene.textures.createCanvas?.(VIGNETTE, 512, 512);
    if (!texture) return false;
    const ctx = texture.getContext();
    const g = ctx.createRadialGradient(256, 256, 34, 256, 256, 205);
    g.addColorStop(0, "rgba(3,9,20,0)");
    g.addColorStop(.55, "rgba(3,9,20,.45)");
    g.addColorStop(1, "rgba(3,9,20,.93)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    texture.refresh();
    return true;
}

export function createSeaHazardArt(scene, map) {
    const owned = [];
    const own = o => { owned.push(o); return o; };
    const below = own(scene.add.graphics().setDepth(-9));
    const above = own(scene.add.graphics().setDepth(84000));
    const screen = own(scene.add.graphics().setScrollFactor(0).setDepth(95000));
    const hud = own(scene.add.graphics().setScrollFactor(0).setDepth(100004));
    const dark = createVignette(scene) ? own(scene.add.image(0, 0, VIGNETTE).setScrollFactor(0).setDepth(92000).setDisplaySize(2500, 1900).setAlpha(0)) : null;
    const text = (size, color) => own(scene.add.text(0, 0, "", { fontFamily: "Georgia, serif", fontSize: `${size}px`, fontStyle: "bold", color, stroke: "#10202c", strokeThickness: 5, align: "center" })
        .setOrigin(.5).setScrollFactor(0).setDepth(100006).setVisible(false));
    const banner = text(26, "#ffe9b0"), tip = text(16, "#ffffff"), waveText = text(28, "#c9f4ff"), waveHint = text(20, "#ffe27a");
    let bannerLeft = 0, flash = 0, hurt = 0, darkness = 0, strikeLeft = 0, strikeAt = null;
    const bursts = [], effects = [];

    // Reusable images: take(name) hands them out each frame, unused ones are hidden.
    const pools = new Map();
    function take(name, texture, depth, screenSpace = false) {
        let pool = pools.get(name);
        if (!pool) pools.set(name, pool = { list: [], used: 0 });
        let image = pool.list[pool.used];
        if (!image) {
            image = own(scene.add.image(0, 0, texture).setDepth(depth));
            if (screenSpace) image.setScrollFactor(0);
            pool.list.push(image);
        }
        pool.used += 1;
        if (image.texture?.key !== texture) image.setTexture(texture);
        image.setVisible(true).setOrigin(.5).setScale(1).setAlpha(1).setRotation(0).setTint(0xffffff).setBlendMode(0);
        return image;
    }
    const glow = (name, x, y, size, color, alpha, depth = 83990) =>
        take(name, "sea3-glow", depth).setPosition(x, y).setDisplaySize(size, size).setTint(color).setAlpha(alpha).setBlendMode(1);
    const ripple = (name, x, y, w, time, offset, depth, alpha = .9) => {
        const image = take(name, "sea3-ripple", depth).setPosition(x, y).setAlpha(alpha);
        image.setFrame(loopFrame(time, 7, 8, offset));
        return image.setDisplaySize(w, w * .62);
    };

    function showBanner(title, subtitle) { banner.setText(title); tip.setText(subtitle); bannerLeft = 3.2; }
    function burst(x, y, color = 0xdff8ff, size = 60) { bursts.push({ x, y, color, size, life: .55 }); }
    function effect(key, x, y, size, duration) { effects.push({ key, x, y, size, duration, age: 0 }); }
    function explode(x, y, size = 190) { effect("sea3-explosion", x, y, size, .85); effect("sea3-splash", x, y + 8, size * .9, .8); }
    function splash(x, y, size = 170) { effect("sea3-splash", x, y, size, .8); }
    function strike(x, y) { strikeAt = { x, y }; strikeLeft = .28; effect("sea3-explosion", x, y, 110, .5); splash(x, y, 190); flash = 1; }
    function damageFlash() { hurt = 1; }

    function render(dt, { hazards, time, player, heading, state, region, boosting, wind, fortsActive, drops = [] }) {
        const camera = scene.cameras.main, view = camera.worldView;
        const width = scene.scale.width, height = scene.scale.height;
        const visible = y => !view?.height || (y > view.y - 220 && y < view.y + view.height + 220);
        below.clear(); above.clear(); screen.clear(); hud.clear();
        for (const pool of pools.values()) pool.used = 0;

        // Shoals: sand and jagged rocks with surf breaking on them.
        for (const r of hazards.reefs) {
            if (!visible(r.y)) continue;
            take("reef", `sea3-reef-${1 + r.id % 3}`, -10.5).setPosition(r.x, r.y - 6).setDisplaySize(168, 126);
            const surf = take("surf", "sea3-foam", -10.4).setPosition(r.x, r.y + 3).setAlpha(.75);
            surf.setFrame(loopFrame(time, 6, 8, r.id * 3.3));
            surf.setDisplaySize(132, 82);
        }
        for (const m of hazards.mines) {
            if (!m.alive || !visible(m.y)) continue;
            const bob = Math.sin(time * 3 + m.id) * 3, lit = (time * 2.4 + m.id * .3) % 1 < .5;
            const tilt = Math.sin(time * 1.7 + m.id * 2) * .12;
            below.fillStyle(0x04121a, .35).fillEllipse(m.x, m.y + 22, 58, 20);
            ripple("mineRipple", m.x, m.y + 15, 96, time, m.id * 2, -8.6);
            glow("mineAura", m.x, m.y + bob, 118, 0xff5a1f, .20 + .10 * Math.sin(time * 6 + m.id), -8.5);
            take("mine", "sea3-mine", 2 + m.y + 20).setPosition(m.x, m.y + bob).setRotation(tilt).setDisplaySize(86, 86);
            // Burning fuse on top of the mine.
            const fx = m.x + Math.sin(tilt) * 36 + 3, fy = m.y + bob - Math.cos(tilt) * 36;
            const fire = take("fuse", "sea3-flame", 84001).setPosition(fx, fy + 3);
            fire.setFrame(loopFrame(time, 14, 8, m.id * 3));
            fire.setOrigin(.5, .86).setDisplaySize(22, 33);
            glow("fuseGlow", fx, fy - 8, 54, 0xffa040, .55 + .2 * Math.sin(time * 17 + m.id));
            if (lit) glow("lamp", m.x - 5, m.y + bob - 2, 26, 0xff2a1a, .95);
        }
        for (const c of hazards.crates) {
            if (!c.alive || !visible(c.y)) continue;
            const bob = Math.sin(time * 2 + c.id) * 3;
            const color = c.loot ? 0xffc93a : 0x58ffa0;
            below.fillStyle(0x04121a, .28).fillEllipse(c.x, c.y + 20, 56, 18);
            ripple("crateRipple", c.x, c.y + 14, 92, time, c.id * 5, -8.6);
            glow("crateAura", c.x, c.y + bob, 108 + 8 * Math.sin(time * 4), color, .62 + .2 * Math.sin(time * 4), -8.5);
            take("crate", c.loot ? "sea3-chest" : "sea3-crate", 2 + c.y + 18).setPosition(c.x, c.y + bob - 3)
                .setRotation(Math.sin(time * 1.6 + c.id) * .09).setDisplaySize(78, 78);
            for (let k = 0; k < 3; k++) {
                const u = (time * .8 + k / 3 + c.id * .37) % 1;
                glow("sparkle", c.x + Math.sin(k * 2.1 + c.id) * 24, c.y + 8 - u * 46, 12 * Math.sin(u * Math.PI) + 1, 0xffffff, Math.sin(u * Math.PI));
            }
        }
        // Parachutes: a shadow grows on the water, then the canopy settles and floats there.
        for (const d of drops) {
            if (!visible(d.y)) continue;
            const kind = 1 + d.id % 3;
            if (!d.landing) {
                take("chuteShadow", "sea3-glow", -8.6).setPosition(d.x, d.y).setTint(0x000000).setAlpha(.3 + .55 * d.descent)
                    .setDisplaySize(50 + 120 * d.descent, 26 + 60 * d.descent);
                const sway = Math.sin(time * 2.4 + d.id) * .11 * (1 - d.descent * .6);
                take("chute", `sea3-chute-${kind}`, 84100).setOrigin(.5, .88).setPosition(d.airX, d.airY + 14).setRotation(sway)
                    .setDisplaySize(104, 143).setAlpha(Math.min(1, d.age * 2.5));
            } else {
                const fade = Math.min(1, (SEA.harborTrial.parachuteDescent + SEA.harborTrial.parachuteLanding - d.age) / .5);
                const settle = Math.min(1, (d.age - SEA.harborTrial.parachuteDescent) / .25);
                take("chuteDown", `sea3-chute-down-${kind}`, d.y).setPosition(d.x, d.y + Math.sin(time * 2.5 + d.id) * 2)
                    .setDisplaySize(118 - 14 * (1 - settle), 82 + 22 * (1 - settle)).setAlpha(fade);
                if (settle < 1) glow("touchdown", d.x, d.y, 130, 0xcdf6ff, (1 - settle) * .8);
            }
        }
        // Golden keys, visible from far away thanks to their light.
        for (const k of hazards.keys) {
            if (!k.alive || !visible(k.y)) continue;
            const bob = Math.sin(time * 2.2 + k.id) * 4;
            ripple("keyRipple", k.x, k.y + 18, 108, time, k.id * 4, -8.6);
            glow("keyAura", k.x, k.y, 150 + 14 * Math.sin(time * 3), 0xffc93a, .7, -8.5);
            take("beam", "sea3-beam", 84090).setOrigin(.5, 1).setPosition(k.x, k.y + 6 + bob).setDisplaySize(46, 210)
                .setTint(0xffd766).setAlpha(.5 + .18 * Math.sin(time * 4 + k.id)).setBlendMode(1);
            take("key", "sea3-key", 84095).setPosition(k.x, k.y - 8 + bob).setDisplaySize(86, 86).setRotation(Math.sin(time * 1.4 + k.id) * .08);
            for (let n = 0; n < 4; n++) {
                const u = (time * .7 + n / 4) % 1;
                glow("keySpark", k.x + Math.sin(n * 1.9 + k.id) * 30, k.y + 10 - u * 80, 14 * Math.sin(u * Math.PI) + 1, 0xfff2b0, Math.sin(u * Math.PI), 84096);
            }
        }
        // Key counter, and an arrow toward the nearest missing key when it is off screen.
        const missing = hazards.keys.filter(k => k.alive);
        const nearKeys = player.y < map.regions[3].y + map.regions[3].height * .8;
        if (nearKeys || missing.length < hazards.keys.length) {
            hud.fillStyle(0x102c3d, .88).fillRoundedRect(width / 2 - 68, 10, 136, 44, 8);
            hazards.keys.forEach((k, i) => take("keyIcon", "sea3-key", 100005, true).setPosition(width / 2 + (i - 1) * 42, 33)
                .setDisplaySize(48, 48).setTint(k.alive ? 0x39454d : 0xffffff));
        }
        if (nearKeys && missing.length && view?.height) {
            const next = missing.reduce((a, b) => Math.hypot(a.x - player.x, a.y - player.y) < Math.hypot(b.x - player.x, b.y - player.y) ? a : b);
            const sx = next.x - camera.scrollX, sy = next.y - camera.scrollY;
            if (sx < 0 || sx > width || sy < 0 || sy > height - (scene.hudCovered ?? 0)) {
                const a = Math.atan2(sy - height / 2, sx - width / 2), pulse = 1 + .12 * Math.sin(time * 7);
                const x = width / 2 + Math.cos(a) * Math.min(width / 2 - 70, 330), y = (height - (scene.hudCovered ?? 0)) / 2 + Math.sin(a) * ((height - (scene.hudCovered ?? 0)) / 2 - 82);
                const tip = (angle, r) => [x + Math.cos(angle) * r * pulse, y + Math.sin(angle) * r * pulse];
                hud.fillStyle(0xffd34d).fillTriangle(...tip(a, 24), ...tip(a + 2.5, 15), ...tip(a - 2.5, 15));
                hud.lineStyle(2, 0x3a2604).strokeTriangle(...tip(a, 24), ...tip(a + 2.5, 15), ...tip(a - 2.5, 15));
                // A small key beside the arrow tells it apart from the harbor compass.
                take("keyPointer", "sea3-key", 100005, true).setPosition(x - Math.cos(a) * 40, y - Math.sin(a) * 40).setDisplaySize(40, 40);
            }
        }
        if (fortsActive) for (const f of hazards.forts) {
            if (!visible(f.y)) continue;
            const aim = Math.atan2(player.y - f.y, player.x - f.x);
            ripple("fortRipple", f.x, f.y + 74, 190, time, f.y * .01, -9.6, .75);
            take("fort", f.silenced ? "sea3-fort-ruined" : "sea3-fort", -9).setOrigin(.5, 92 / 240).setPosition(f.x, f.y).setDisplaySize(166, 199);
            if (f.silenced) {
                for (let k = 0; k < 3; k++) {
                    const fire = take("fortFire", "sea3-flame", -8.7).setPosition(f.x - 22 + k * 22, f.y + 6 - (k % 2) * 8);
                    fire.setFrame(loopFrame(time, 12, 8, k * 3));
                    fire.setOrigin(.5, .86).setDisplaySize(30, 46 + (k % 2) * 12);
                }
                for (let k = 0; k < 5; k++) {
                    const u = (time * .35 + k / 5) % 1;
                    above.fillStyle(0x23262a, (1 - u) * .42).fillCircle(f.x + Math.sin(u * 5 + k) * 12 + u * 30, f.y - 24 - u * 100, 9 + u * 20);
                }
                glow("fortGlow", f.x, f.y - 6, 130, 0xff7a20, .35 + .1 * Math.sin(time * 11), -8.6);
            } else {
                take("cannon", "sea3-cannon", -8.8).setOrigin(20 / 96, .5).setPosition(f.x, f.y - 6).setRotation(aim).setDisplaySize(80, 27);
            }
        }
        const target = (x, y, radius, left, total) => {
            const u = 1 - Math.max(0, left) / total;
            below.fillStyle(0xff3d2d, .08 + .2 * u).fillCircle(x, y, radius);
            below.lineStyle(3, 0xff7a5c, .95);
            for (let k = 0; k < 8; k++) below.beginPath().arc(x, y, radius, time * 1.8 + k * TAU / 8, time * 1.8 + k * TAU / 8 + .5).strokePath();
            below.lineStyle(2, 0xffd0a0, .9).strokeCircle(x, y, radius * (1 - u) + 4);
            glow("targetGlow", x, y, radius * 2.6, 0xff4020, .12 + .3 * u, -8.9);
        };
        for (const b of hazards.bolts) target(b.x, b.y, U.boltRadius, b.left, U.boltWarning);
        for (const s of hazards.shells) {
            target(s.x, s.y, U.fortRadius, s.left, U.fortWarning);
            const u = 1 - Math.max(0, s.left) / U.fortWarning;
            const x = s.fx + (s.x - s.fx) * u, y = s.fy + (s.y - s.fy) * u;
            const lift = v => Math.sin(v * Math.PI) * 130;
            above.fillStyle(0x020a0f, .32).fillEllipse(x, y, 16, 9);
            for (let k = 1; k <= 7; k++) {
                const v = Math.max(0, u - k * .022);
                above.fillStyle(0x5d646a, .5 - k * .06).fillCircle(s.fx + (s.x - s.fx) * v, s.fy + (s.y - s.fy) * v - lift(v), 4 + k);
            }
            glow("ballGlow", x, y - lift(u), 44, 0xff8a30, .75, 84002);
            take("ball", "sea3-ball", 84003).setPosition(x, y - lift(u)).setDisplaySize(22, 22);
            if (u < .1) {
                const fire = take("muzzle", "sea3-flame", 84004).setPosition(s.fx, s.fy - 6);
                fire.setOrigin(.5, .86).setRotation(Math.atan2(s.y - s.fy, s.x - s.fx) + Math.PI / 2).setDisplaySize(34, 62);
                glow("muzzleGlow", s.fx, s.fy - 6, 100, 0xffb050, .8, 84002);
            }
        }
        // Lightning bolt that just struck.
        strikeLeft = Math.max(0, strikeLeft - dt);
        if (strikeLeft > 0 && strikeAt) {
            const alpha = Math.min(1, strikeLeft / .2);
            const points = [];
            for (let i = 0; i <= 11; i++) {
                const u = i / 11;
                points.push({ x: strikeAt.x + Math.sin(i * 7.3 + strikeAt.y) * 26 * (1 - u), y: strikeAt.y - 420 * (1 - u) });
            }
            for (const [thick, color, a] of [[14, 0x6f9bff, .3], [7, 0xbcd4ff, .7], [3, 0xffffff, 1]]) {
                above.lineStyle(thick, color, a * alpha);
                for (let i = 0; i < 11; i++) above.lineBetween(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
                above.lineStyle(thick * .5, color, a * alpha * .8).lineBetween(points[5].x, points[5].y, points[5].x + 46, points[5].y + 54);
            }
            glow("strikeGlow", strikeAt.x, strikeAt.y, 230, 0xbfd8ff, alpha);
        }
        for (let i = effects.length - 1; i >= 0; i--) {
            const e = effects[i]; e.age += dt;
            if (e.age >= e.duration) { effects.splice(i, 1); continue; }
            const boom = e.key === "sea3-explosion";
            const image = take(boom ? "boom" : "splash", e.key, boom ? 84020 : 84010).setPosition(e.x, e.y);
            image.setFrame(Math.min(11, Math.floor(e.age / e.duration * 12)));
            image.setDisplaySize(e.size, e.size);
            if (boom) glow("boomGlow", e.x, e.y, e.size * 1.7, 0xff9a30, Math.max(0, .8 - e.age * 2), 84015);
        }
        // Pickup sparkle.
        for (let i = bursts.length - 1; i >= 0; i--) {
            const b = bursts[i]; b.life -= dt;
            if (b.life <= 0) { bursts.splice(i, 1); continue; }
            const u = 1 - b.life / .55;
            above.lineStyle(4, b.color, 1 - u).strokeCircle(b.x, b.y, 10 + u * b.size);
            for (let k = 0; k < 10; k++) {
                const a = k * TAU / 10 + b.size;
                glow("spark", b.x + Math.cos(a) * u * b.size, b.y + Math.sin(a) * u * b.size - Math.sin(u * Math.PI) * 22, 22 * (1 - u) + 4, b.color, 1 - u, 84030);
            }
        }
        if (boosting) for (let k = 0; k < 12; k++) {
            const u = (time * 2.6 + k / 12) % 1, side = k % 2 ? 1 : -1;
            const bx = -Math.cos(heading), by = -Math.sin(heading);
            ripple("wake", player.x + bx * (45 + u * 90) - by * side * (12 + u * 34),
                player.y + by * (45 + u * 90) + bx * side * (12 + u * 34), 24 + u * 46, time, k, -8.4, 1 - u);
        }
        // A battered ship catches fire.
        if (state.integrity < 35) {
            const count = state.integrity < 18 ? 3 : 1;
            for (let k = 0; k < count; k++) {
                const along = [-14, 18, -36][k];
                const x = player.x + Math.cos(heading) * along + (k - 1) * 5, y = player.y + Math.sin(heading) * along * .75 - 8;
                const fire = take("shipFire", "sea3-flame", 84005).setPosition(x, y);
                fire.setFrame(loopFrame(time, 13, 8, k * 3));
                fire.setOrigin(.5, .86).setDisplaySize(24, 36);
                glow("shipGlow", x, y - 10, 62, 0xff8a30, .45, 84004);
                for (let j = 0; j < 3; j++) {
                    const u = (time * .7 + j / 3 + k * .2) % 1;
                    above.fillStyle(0x1d2023, (1 - u) * .35).fillCircle(x + u * 16, y - 30 - u * 56, 5 + u * 11);
                }
            }
        }

        // Giant wave: a wall of water closing in from the side it comes from.
        const wave = hazards.wave;
        waveText.setVisible(Boolean(wave));
        if (wave) {
            const u = 1 - Math.max(0, wave.left) / U.waveWarning, depth = 30 + u * u * 190;
            // A curling band of water: dark swell, lighter face, then a bright foam crest.
            const north = wave.from === "north", span = north ? width : height;
            const point = (along, out) => north ? { x: along, y: out }
                : wave.from === "west" ? { x: out, y: along } : { x: width - out, y: along };
            const crest = (i, inset) => {
                const along = i * span / 40;
                return point(along, Math.max(0, depth - inset + Math.sin(along * .018 + time * 5) * 13 + Math.sin(along * .047 - time * 3) * 6));
            };
            for (const [inset, color, alpha] of [[0, 0x8fe3e6, .42], [10, 0x3fb3c4, .5], [26, 0x2388a6, .5], [50, 0x146282, .5], [82, 0x0c4563, .55], [124, 0x072c46, .5]]) {
                screen.fillStyle(color, alpha).beginPath();
                const start = point(0, 0); screen.moveTo(start.x, start.y);
                for (let i = 0; i <= 40; i++) { const c = crest(i, inset); screen.lineTo(c.x, c.y); }
                const end = point(span, 0); screen.lineTo(end.x, end.y);
                screen.closePath().fillPath();
            }
            for (const [inset, thick, alpha] of [[20, 3, .4], [44, 2, .26]]) {
                screen.lineStyle(thick, 0xe6fbff, alpha);
                for (let i = 0; i < 40; i++) { const a = crest(i, inset), b = crest(i + 1, inset); screen.lineBetween(a.x, a.y, b.x, b.y); }
            }
            const turn = north ? 0 : Math.PI / 2;
            for (let k = 0, n = Math.ceil(span / 86); k <= n; k++) {
                const c = crest((k + (time * .5) % 1) * 40 / n, 4);
                const foam = take("waveFoam", "sea3-ripple", 95001, true).setPosition(c.x, c.y).setRotation(turn);
                foam.setFrame(loopFrame(time, 9, 8, k * 3));
                foam.setDisplaySize(150, 64);
            }
            waveText.setText(wave.from === "north" ? "WAVE AHEAD" : wave.from === "west" ? "WAVE FROM THE LEFT" : "WAVE FROM THE RIGHT")
                .setPosition(width / 2, 124).setAlpha(.75 + .25 * Math.sin(time * 14));
            // A big arrow from the ship shows where the bow has to point; it turns green once it does.
            const source = WAVE_SOURCE[wave.from], facing = Math.abs(wrapAngle(heading - source)) <= U.waveFacing;
            const color = facing ? 0x6dff8f : 0xffd23f;
            const along = (r, side = 0) => [player.x + Math.cos(source) * r - Math.sin(source) * side, player.y + Math.sin(source) * r + Math.cos(source) * side];
            const push = facing ? 0 : Math.abs(Math.sin(time * 7)) * 14;
            above.lineStyle(20, 0x10202c, .75).lineBetween(...along(72 + push), ...along(150 + push));
            above.lineStyle(12, color, .95).lineBetween(...along(74 + push), ...along(150 + push));
            above.fillStyle(0x10202c, .75).fillTriangle(...along(196 + push), ...along(140 + push, 38), ...along(140 + push, -38));
            above.fillStyle(color).fillTriangle(...along(188 + push), ...along(146 + push, 28), ...along(146 + push, -28));
            const [tx, ty] = along(wave.from === "north" ? 224 : 150);
            waveHint.setText(facing ? "HOLD!" : "TURN HERE").setColor(facing ? "#8dffab" : "#ffe27a")
                .setPosition((tx - camera.scrollX) * (camera.zoom || 1), (ty - camera.scrollY) * (camera.zoom || 1) + (wave.from === "north" ? 0 : -44));
        }
        waveHint.setVisible(Boolean(wave));

        darkness += ((region === 2 ? 1 : 0) - darkness) * Math.min(1, dt * 1.2);
        if (dark) {
            const zoom = camera.zoom || 1;
            dark.setPosition((player.x - camera.scrollX) * zoom, (player.y - camera.scrollY) * zoom).setAlpha(darkness * .88);
        }
        flash = Math.max(0, flash - dt * 3.2); hurt = Math.max(0, hurt - dt * 2.4);
        if (flash > 0) screen.fillStyle(0xf2f7ff, flash * .45).fillRect(0, 0, width, height);
        const danger = state.integrity < 22 ? .45 + .3 * Math.sin(time * 6) : 0;
        const red = Math.max(hurt, danger);
        if (red > 0) for (let i = 0; i < 6; i++) screen.lineStyle(8, 0xc93a2c, red * (.6 - i * .09)).strokeRect(4 + i * 8, 4 + i * 8, width - 8 - i * 16, height - 8 - i * 16);

        // Wind gauge (Shift) and route strip.
        const floor = height - (scene.hudCovered ?? 0); // lowest row not hidden by the HUD
        hud.fillStyle(0x102c3d, .92).fillRoundedRect(14, floor - 44, 156, 30, 6);
        hud.fillStyle(0x3b5560).fillRect(56, floor - 34, 104, 10);
        hud.fillStyle(wind < U.windMinStart ? 0x8b98a0 : boosting ? 0xffffff : 0x9fe4f2).fillRect(56, floor - 34, 104 * wind, 10);
        hud.lineStyle(2, 0xf0d89a).lineBetween(28, floor - 21, 28, floor - 39);
        hud.fillStyle(0xf0d89a).fillTriangle(30, floor - 39, 46, floor - 29, 30, floor - 25);
        const top = 130, bottom = floor - 40, x = width - 22;
        const at = y => top + (bottom - top) * y / map.height;
        hud.fillStyle(0x102c3d, .85).fillRoundedRect(x - 9, top - 12, 18, bottom - top + 24, 9);
        map.regions.forEach((r, i) => hud.fillStyle([0x7f8c8d, 0x6fa8c9, 0x4a5f8f, 0xb5604a, 0x6f9c62][i]).fillRect(x - 3, at(r.y) + 1, 6, at(r.y + r.height) - at(r.y) - 2));
        for (const k of hazards.keys) if (k.alive) hud.fillStyle(0xfff2b0).fillRect(x - 6, at(k.y) - 3, 12, 6);
        hud.fillStyle(0xffd34d).fillCircle(x, at(player.y), 7);
        hud.lineStyle(2, 0x10202c).strokeCircle(x, at(player.y), 7);

        bannerLeft = Math.max(0, bannerLeft - dt);
        banner.setVisible(bannerLeft > 0); tip.setVisible(bannerLeft > 0);
        if (bannerLeft > 0) {
            const alpha = Math.min(1, bannerLeft / .5, (3.2 - bannerLeft) / .25 + .1);
            banner.setPosition(width / 2, 150).setAlpha(alpha); tip.setPosition(width / 2, 182).setAlpha(alpha);
        }
        for (const pool of pools.values()) for (let i = pool.used; i < pool.list.length; i++) pool.list[i].setVisible(false);
    }
    function destroy() {
        for (const o of owned) o.destroy();
        owned.length = bursts.length = effects.length = 0;
        pools.clear();
        if (scene.textures.exists(VIGNETTE)) scene.textures.remove(VIGNETTE);
    }
    return { render, showBanner, burst, explode, splash, strike, damageFlash, destroy };
}
