/**
 * Ready to Sail — quay phase (contract §3–§4).
 * Collect the hammer and six planks, jump crates and rolling barrels, duck under
 * crane loads and cross the gangway into the cargo hold. Barrels and cranes cost a
 * heart; with no hearts left the level fails. Every attempt has a new layout.
 * Drawn in the same 1080×630 world style as the deck: (u along the pier, v across it).
 */
const W = 1080, H = 630;
const SLOPE = -.105, ORIGIN = 402, END = 4420, TOP = 640;
const PIER_DEPTH = 190, DOOR_U = 4140, BOARD_V = -96;
const WALK = .195, RUN_SPEED = .30, DUCK_SPEED = .11;
const JUMP_MS = 700, JUMP_HEIGHT = 96, CLEAR_HEIGHT = 40;
const PLANKS_NEEDED = 6;
const BARRELS = [38, 98, 158];
const HEARTS = 3, SAFE_MS = 1500, FAIL_MS = 1400;
// Crane cycle (ms): down, rising, up, lowering. Raised this high she can walk under it.
const DOWN_MS = 2000, MOVE_MS = 700, UP_MS = 2200, LIFT = 92, WALK_UNDER = 45;
const CYCLE = DOWN_MS + UP_MS + 2 * MOVE_MS;
const smooth = t => t * t * (3 - 2 * t);
/** How high the load of the crane at \`u\` is raised at \`time\`. */
export function craneLift(u, time) {
    const t = (time + u * 7) % CYCLE;
    if (t < DOWN_MS) return 0;
    if (t < DOWN_MS + MOVE_MS) return LIFT * smooth((t - DOWN_MS) / MOVE_MS);
    if (t < DOWN_MS + MOVE_MS + UP_MS) return LIFT;
    return LIFT * (1 - smooth((t - DOWN_MS - MOVE_MS - UP_MS) / MOVE_MS));
}
const SEGMENT_FROM = 380, SEGMENT = 500, BARREL_RUN = 280;
const BARREL_SPEED = [.15, .2], BARREL_GAP = [2000, 2900];

/** A new obstacle order and new pickup spots for every attempt. */
export function createLayout(random = Math.random) {
    const between = (a, b) => a + random() * (b - a);
    const shuffle = list => {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    };
    const kinds = shuffle(["crate", "crate", "crate", "crane", "crane", "barrels", "barrels"]);
    const crates = [], cranes = [], zones = [], gaps = [];
    kinds.forEach((kind, i) => {
        const start = SEGMENT_FROM + i * SEGMENT;
        const u = Math.round(start + between(190, 310));
        if (kind === "crate") crates.push(u);
        else if (kind === "crane") cranes.push(u);
        else zones.push({ from: u - BARREL_RUN / 2, to: u + BARREL_RUN / 2, next: 0 });
        // Free planking before this segment's obstacle.
        gaps.push(start + between(10, 30));
    });
    gaps.push(SEGMENT_FROM + kinds.length * SEGMENT + between(20, 60));
    // Seven of the eight free spots: six planks and the hammer.
    const spots = shuffle(gaps).slice(0, 7);
    const pickups = spots.map((u, i) => ({
        kind: i === 0 ? "hammer" : "planks", u: Math.round(u), v: Math.round(between(45, 160))
    })).sort((a, b) => a.u - b.u);
    return { crates, cranes, zones, pickups };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ground = (u, v) => ORIGIN + v + SLOPE * u;
// Sprites pre-rendered in 3D with the pier camera: [offset x, offset y, width, height]
// from the object's ground origin. A point at depth v shows SKEW*v further right.
const SPRITES = {
    crate: [-43, -80, 87, 115],
    crate2: [-37, -80, 75, 113],
    crate3: [-41, -80, 83, 115],
    barrels: [-61, -79, 115, 111],
    cargo: [-79, -105, 158, 145],
    bollard: [-19, -61, 38, 73],
    planks: [-53, -35, 102, 57],
    crane: [9, -380, 155, 373],
    load: [-40, -129, 130, 242],
    pier: [-234, -35, 554, 342],
    gang: [-91, -150, 161, 173],
    doorframe: [-75, -160, 152, 181],
    doorleaf: [-49, -126, 98, 128],
    ship: [-629, -700, 1579, 925],
    ship2: [-486, -600, 1202, 786],
    ship3: [-454, -600, 1121, 777],
    barrel: [-36, -71, 72, 95]
};
const SKEW = .255, MID = 95, skew = v => SKEW * (v - MID);
const HAMMER_X = -29, HAMMER_Y = -31;
const TILE = 460, DOOR_SCALE = .85, TIP_H = 318;
const root = "/assets/sprites/props/ship-repair/quay/";
// Crouch poses, laid out frame for frame like the walk sheet so they share its atlas.
const CROUCH_SHEET = "/assets/sprites/player/pirate-swordswoman-256px-sheet-crouch.png";
const files = Object.keys(SPRITES);

export function loadQuay(scene) {
    if (!scene.textures.exists("quay-crouch")) scene.load.image("quay-crouch", CROUCH_SHEET);
    for (const name of files) {
        if (!scene.textures.exists(`quay-${name}`)) scene.load.image(`quay-${name}`, `${root}quay-${name}.png`);
    }
}

export function createQuayRuntime({ scene, context: c, images: im, atlas, input, isDuckHeld, onCollect, onBoard, onFail, random = Math.random }) {
    const source = key => {
        if (!scene.textures.exists(key)) throw new Error(`Missing texture: ${key}`);
        return scene.textures.get(key).getSourceImage();
    };
    const art = Object.fromEntries(files.map(n => [n, source(`quay-${n}`)]));
    const crouchSheet = source("quay-crouch");
    const sea = source("deck-sea"), rope = source("deck-zip-rope");

    const fresh = () => ({
        x: 130, v: 100, z: 0, dir: "E", anim: "idle", time: 0, jump: -1,
        hammer: false, planks: 0, taken: new Set(), barrels: [],
        knock: null, flash: 0, safe: 0, hearts: HEARTS, failedAt: 0, failureSent: false, door: 0, message: "", until: 0,
        started: false, paused: false, boarded: false, destroyed: false
    });
    const state = fresh();
    const layout = createLayout(random);
    let camX = 0;
    const ready = () => state.hammer && state.planks >= PLANKS_NEEDED;

    /* ---------- drawing helpers ---------- */
    function canvas(w, h) { const z = document.createElement("canvas"); z.width = w; z.height = h; return z; }
    function rectified(img, w, h, u, v, size) {
        const tile = canvas(size, size), q = tile.getContext("2d");
        q.setTransform(size / w, -size / w, size / h, size / h, -size / 2, size / 2);
        q.drawImage(img, u, v, w, h, 0, 0, w, h);
        return tile;
    }
    const ink = "#321d15", gold = "#efbd68";
    function line(g, a, b, d, e, color, w = 2) {
        g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.strokeStyle = color; g.lineWidth = w; g.stroke();
    }
    function ellipse(g, a, b, w, h, color) {
        g.fillStyle = color; g.beginPath(); g.ellipse(a, b, w, h, 0, 0, Math.PI * 2); g.fill();
    }
    function cord(g, a, b, u, v, w = 5) {
        const length = Math.hypot(u - a, v - b), h = w * 1.5;
        g.save(); g.translate(a, b); g.rotate(Math.atan2(v - b, u - a));
        for (let d = 0; d < length;) {
            const step = Math.min(length - d, 220 * h / 18);
            g.drawImage(rope, 0, 0, step * 18 / h, 18, d, -h / 2, step + .5, h); d += step;
        }
        g.restore();
    }
    function sag(g, ax, ay, bx, by, bend, w = 6) {
        let px = ax, py = ay;
        for (let i = 1; i <= 10; i++) {
            const t = i / 10, x1 = ax + (bx - ax) * t, y1 = ay + (by - ay) * t + 2 * bend * t * (1 - t);
            cord(g, px, py, x1, y1, w); px = x1; py = y1;
        }
    }
    function sprite(g, name, x, y, scale = 1) {
        const [dx, dy, w, h] = SPRITES[name];
        g.drawImage(art[name], x + dx * scale, y + dy * scale, w * scale, h * scale);
    }
    // A moored ship: (u, v) is the point of its near waterline, \`foot\` its height in the render.
    function ship(g, name, u, v, foot, dx = 0) {
        sprite(g, name, u - dx, ground(u, v) - foot);
    }

    /* ---------- static harbour, rendered once ---------- */
    const scenery = canvas(END, TOP + H + 140);
    function buildScenery() {
        const g = scenery.getContext("2d");
        g.save(); g.translate(0, TOP);
        // Farther ships first, then the one she boards.
        ship(g, "ship3", 2350, -150, 105);
        ship(g, "ship2", 1000, -118, 115);
        ship(g, "ship", DOOR_U, -74, 96, 420);
        for (let u = 210; u < END; u += 370) {
            if (Math.abs(u - DOOR_U) < 190) continue;
            sprite(g, "bollard", u, ground(u, 8));
            sag(g, u, ground(u, 8) - 34, u + 110, ground(u + 110, -120), 22, 5);
        }
        for (let u = 0; u < END + TILE; u += TILE) sprite(g, "pier", u, ground(u, 0));
        sprite(g, "gang", DOOR_U - skew(MID), ground(DOOR_U - skew(MID), 0));
        g.restore();
    }

    /* ---------- moving parts ---------- */
    function drawDoor() {
        const x = DOOR_U + SKEW * BOARD_V, y = ground(x, BOARD_V);
        const w = 98 * DOOR_SCALE, h = 122 * DOOR_SCALE;
        // Sheared like the pier, so the sill follows the slope.
        c.save(); c.translate(x, y); c.transform(1, SLOPE, 0, 1, 0, 0);
        const inside = c.createRadialGradient(0, -34, 4, 0, -48, 80);
        inside.addColorStop(0, "#d79a48"); inside.addColorStop(.4, "#4a2a16"); inside.addColorStop(1, "#0d0806");
        c.fillStyle = inside; c.fillRect(-w / 2, -h - 4, w, h + 4);
        c.restore();
        const half = w / 2 * (1 - state.door), slide = w / 2 * state.door;
        for (const side of [-1, 1]) {
            if (half < 1) continue;
            c.save();
            c.beginPath(); c.rect(side < 0 ? x - w / 2 : x + w / 2 - half, y - h - 24, half, h + 48); c.clip();
            sprite(c, "doorleaf", x + side * slide, y + side * slide * SLOPE, DOOR_SCALE);
            c.restore();
        }
        sprite(c, "doorframe", x, y, DOOR_SCALE);
        if (!ready() && im["ladder-lock"]) c.drawImage(im["ladder-lock"], x - 20, y - 84, 40, 46);
    }
    function drawDecor(u, i) {
        sprite(c, i % 2 ? "cargo" : "barrels", u, ground(u, -2));
    }
    function drawCrate(u, v, look) {
        const y = ground(u, v);
        ellipse(c, u + 6, y + 4, 44, 15, "#2b150970");
        // Three looks, chosen by position so a stack never changes between frames.
        sprite(c, ["crate", "crate2", "crate3"][look % 3], u, y);
    }
    const hop = b => layout.crates.reduce((h, k) => Math.max(h, 68 * (1 - ((b.u - k) / 85) ** 2)), 0);
    function drawBarrel(b, v, stagger) {
        const u = b.u + skew(v) + stagger, y = ground(u, v);
        const [dx, dy, w, h] = SPRITES.barrel;
        const frame = (8 - Math.floor(state.time / 51) % 8) % 8;
        ellipse(c, u + 4, y + 4, 36, 13, "#2b150966");
        c.save(); c.globalAlpha = clamp((b.u - b.end) / 70, 0, 1);
        c.drawImage(art.barrel, frame * w, 0, w, h, u + dx, y + dy - hop(b), w, h);
        c.restore();
    }
    // One wide bundle of timber hangs from the jib and spans the whole pier.
    const craneX = u => u - SKEW * MID;
    function drawCraneBack(u) {
        const x = craneX(u);
        line(c, x + SKEW * 14, ground(u + skew(14), 14), x + SKEW * 180, ground(u + skew(180), 180), "#1d0d0538", 60);
        sprite(c, "crane", x, ground(x, 0));
    }
    function drawCraneLoad(u) {
        const x = craneX(u), y = ground(x, 0), lift = craneLift(u, state.time);
        const px = x + SKEW * MID, py = y + MID - TIP_H, hook = y + MID - 219 - lift;
        // It trembles just before coming down.
        const t = (state.time + u * 7) % CYCLE, warn = t > CYCLE - MOVE_MS - 450 && t < CYCLE - MOVE_MS;
        const shake = warn ? Math.sin(state.time * .08) * 2 : 0;
        c.save(); c.translate(px, py); c.rotate(Math.sin(state.time * .0022 + u) * .012); c.translate(-px + shake, -py);
        cord(c, px - 5, py, px - 5, hook, 5); cord(c, px + 5, py, px + 5, hook, 5);
        sprite(c, "load", x, y - lift);
        c.restore();
    }
    function drawPickup(p) {
        const bob = Math.sin(state.time * .004 + p.u) * 5, y = ground(p.u, p.v);
        const mid = y - 24;
        const glow = c.createRadialGradient(p.u, mid + bob, 4, p.u, mid + bob, 42);
        glow.addColorStop(0, "#ffe2955c"); glow.addColorStop(1, "#ffd76a00");
        ellipse(c, p.u, mid + bob, 42, 42, glow);
        ellipse(c, p.u, y, 30, 9, "#2b15097a");
        if (p.kind === "planks") sprite(c, "planks", p.u, mid + 7 + bob, 1.08);
        else {
            c.save(); c.translate(p.u, mid + bob); c.rotate(-.5);
            c.drawImage(im.hammer, HAMMER_X, HAMMER_Y, 60, 60); c.restore();
        }
    }
    function drawPlayer() {
        const duck = ducking(), anim = duck ? "walk" : state.anim;
        const data = atlas[anim], fps = data.meta.grab3d.clips[0].fps;
        const frames = data.frames;
        let count = 0;
        while (frames[`${anim}_${state.dir}_${String(count).padStart(2, "0")}`]) count++;
        // Crouched and still she holds one pose; creeping forward she steps more slowly than she walks.
        const still = duck && state.anim === "idle";
        const i = still ? 5 : count ? Math.floor(state.time / 1000 * fps * (duck ? .7 : 1)) % count : 0;
        const f = frames[`${anim}_${state.dir}_${String(i).padStart(2, "0")}`] || Object.values(frames)[0];
        const size = 151, feet = ground(state.x, state.v);
        ellipse(c, state.x, feet, size * .16 * (1 - state.z / 260), size * .052, "#290e0a60");
        c.save();
        if (state.time < state.flash && Math.floor(state.time / 80) % 2) c.filter = "brightness(2.4)";
        c.translate(state.x, feet - state.z);
        const a = f.frame;
        c.drawImage(duck ? crouchSheet : im[anim], a.x, a.y, a.w, a.h, -size * f.pivot.x, -size * f.pivot.y, size, size);
        c.restore();
    }
    function box(text, y = H - 34) {
        c.font = "bold 16px Georgia"; c.textAlign = "center"; c.textBaseline = "middle";
        const w = c.measureText(text).width + 40;
        c.fillStyle = "#10222bf0"; c.beginPath(); c.roundRect((W - w) / 2, y - 18, w, 36, 10); c.fill();
        c.strokeStyle = "#dfb575"; c.lineWidth = 1; c.stroke();
        c.fillStyle = "#ffe7b8"; c.fillText(text, W / 2, y + 1);
    }
    function hint() {
        if (state.time < state.until) return state.message;
        const ahead = (u, d = 150) => u - state.x > -20 && u - state.x < d;
        if (layout.crates.some(u => ahead(u))) return "Space · Jump over the crates";
        if (layout.zones.some(z => state.x > z.from - 130 && state.x < z.to - 20)
            || state.barrels.some(b => b.u > state.x && b.u - state.x < 300)) return "Space · Jump over the rolling barrels";
        const crane = layout.cranes.find(u => ahead(u, 170));
        if (crane !== undefined) return craneLift(crane, state.time) < WALK_UNDER
            ? "Wait for the load to rise, or hold R to duck" : "The load is up · Walk through now";
        if (Math.abs(state.x - DOOR_U) < 190) return ready() ? "↑ · Cross the gangway into the ship" : "You need the hammer and all the planks";
        return "Follow the pier to the ship";
    }
    function drawGuide() {
        // Point at the nearest thing still missing, then at the door.
        let missing = null;
        layout.pickups.forEach((p, i) => {
            if (!state.taken.has(i) && (!missing || Math.abs(p.u - state.x) < Math.abs(missing.u - state.x))) missing = p;
        });
        const target = missing ? [missing.u, ground(missing.u, missing.v) - 92] : [DOOR_U, ground(DOOR_U, -228) - 34];
        const sx = target[0] - camX, sy = target[1] - SLOPE * camX + Math.sin(state.time * .006) * 6;
        const off = sx < 40 || sx > W - 40;
        c.save(); c.translate(clamp(sx, 40, W - 40), off ? H * .42 : Math.max(36, sy));
        c.rotate(off ? (sx < 40 ? Math.PI / 2 : -Math.PI / 2) : 0);
        c.beginPath(); c.moveTo(-8, -20); c.lineTo(8, -20); c.lineTo(8, -4); c.lineTo(17, -4); c.lineTo(0, 16); c.lineTo(-17, -4); c.lineTo(-8, -4); c.closePath();
        c.fillStyle = gold; c.strokeStyle = ink; c.lineWidth = 3; c.stroke(); c.fill();
        c.restore();
    }
    function drawHearts() {
        c.fillStyle = "#10222bf0"; c.beginPath(); c.roundRect(14, 14, 36 * HEARTS + 16, 42, 10); c.fill();
        c.strokeStyle = "#dfb575"; c.lineWidth = 1; c.stroke();
        for (let i = 0; i < HEARTS; i++) {
            c.save(); c.translate(40 + i * 36, 35);
            c.beginPath(); c.moveTo(0, 11);
            c.bezierCurveTo(-22, -3, -11, -18, 0, -6); c.bezierCurveTo(11, -18, 22, -3, 0, 11);
            c.fillStyle = i < state.hearts ? "#d63a34" : "#3b2b2b"; c.fill();
            c.strokeStyle = gold; c.lineWidth = 2; c.stroke(); c.restore();
        }
    }
    function drawFailure() {
        c.fillStyle = "#06141acc"; c.fillRect(0, 0, W, H);
        box("Out of hearts!", H / 2);
    }
    const ocean = c.createPattern(rectified(sea, 768, 384, 0, 0, 480), "repeat");
    function render() {
        if (state.destroyed) return;
        const shift = SLOPE * camX;   // keeps the slanted pier level on screen
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = "#17666f"; c.fillRect(0, 0, W, H);
        c.save(); c.translate(-camX, -shift); c.fillStyle = ocean; c.fillRect(camX, shift, W, H);
        for (let i = 0; i < 70; i++) {
            const u = camX - 40 + (i * 197 + state.time * .012) % (W + 80), y = shift + (i * 83) % H;
            line(c, u, y, u + 12 + i % 4 * 5, y - 1, "#c9f6ee55", 2);
        }
        c.restore();
        c.drawImage(scenery, -camX, -shift - TOP);
        c.translate(-camX, -shift);
        drawDoor();
        const layers = [];
        const visible = u => u > camX - 260 && u < camX + W + 260;
        [285, 850, 1190, 1680, 2240, 2590, 3120, 3640, 4330].forEach((u, i) => {
            const busy = layout.cranes.some(k => u > k - 160 && u < k + 200)
                || layout.pickups.some(p => Math.abs(p.u - u) < 100);
            if (!busy && visible(u)) drawDecor(u, i);
        });
        layout.cranes.filter(visible).forEach(drawCraneBack);
        layout.crates.forEach((u, i) => { if (visible(u)) [40, 108, 176].forEach((v, j) => layers.push([v, () => drawCrate(u + skew(v), v, i + j + 1)])); });
        for (const b of state.barrels) if (visible(b.u)) BARRELS.forEach((v, i) => layers.push([v, () => drawBarrel(b, v, [-11, 11, -7][i])]));
        layout.pickups.forEach((p, i) => { if (!state.taken.has(i) && visible(p.u)) layers.push([p.v, () => drawPickup(p)]); });
        // Jumping or crouching, she stays visible in front of what she is passing.
        const under = layout.cranes.some(u => Math.abs(state.x - u - skew(state.v)) < 75);
        layers.push([under ? 399 : state.z > 30 ? 999 : state.v, drawPlayer]);
        for (const u of layout.cranes) if (visible(u)) layers.push([400, () => drawCraneLoad(u)]);
        layers.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw());
        for (let u = 70; u < END; u += 430) if (visible(u)) sprite(c, "bollard", u + skew(PIER_DEPTH), ground(u + skew(PIER_DEPTH), PIER_DEPTH - 2), .8);
        c.restore();
        if (state.started && !state.boarded) {
            drawHearts();
            if (state.failedAt) drawFailure(); else { drawGuide(); box(hint()); }
        }
    }

    /* ---------- simulation ---------- */
    const blocks = u => craneLift(u, state.time) < WALK_UNDER;
    const ducking = () => state.z === 0 && !state.knock && Boolean(isDuckHeld?.());
    function say(text, ms = 1600) { state.message = text; state.until = state.time + ms; }
    function allowed(u, v) {
        if (u < 60 || u > END - 120) return false;
        if (v >= 18 && v <= PIER_DEPTH - 12) return true;
        // The gangway; the door stays shut until the hammer and planks are collected.
        return Math.abs(u - DOOR_U) <= 42 && v < 18 && v >= (ready() ? BOARD_V - 4 : -42);
    }
    const blockedByCrate = (u, v = state.v) => state.z < CLEAR_HEIGHT && v > 0 && layout.crates.some(k => Math.abs(u - k - skew(v)) < 30);
    function damage(message) {
        if (state.time < state.safe || state.failedAt) return;
        state.hearts -= 1;
        state.safe = state.time + SAFE_MS;
        state.flash = state.time + 900;
        say(`${message} (${state.hearts} ${state.hearts === 1 ? "heart" : "hearts"} left)`);
        if (state.hearts <= 0) state.failedAt = state.time;
    }
    function bumpBack(u) {
        state.x = u; state.knock = { left: 280 }; state.jump = -1; state.z = 0;
    }
    function step(dt) {
        state.time += dt;
        if (state.failedAt) {
            // The level is over; the game's failure screen offers a new attempt.
            if (!state.failureSent && state.time - state.failedAt >= FAIL_MS) {
                state.failureSent = true;
                onFail?.();
            }
            return;
        }
        if (ready()) state.door = Math.min(1, state.door + dt / 600);
        if (state.jump >= 0) {
            state.jump += dt;
            const t = state.jump / JUMP_MS;
            state.z = t >= 1 ? 0 : JUMP_HEIGHT * 4 * t * (1 - t);
            if (t >= 1) {
                state.jump = -1;
                // Never land inside a crate stack.
                const k = layout.crates.find(k => Math.abs(state.x - k - skew(state.v)) < 30);
                if (k !== undefined && state.v > 0) {
                    const at = k + skew(state.v);
                    state.x = at + (state.x < at ? -30 : 30);
                }
            }
        }
        // Each barrel stretch only runs while she is near it.
        for (const z of layout.zones) {
            if (state.x > z.from - 320 && state.x < z.to - 90 && state.time >= z.next) {
                state.barrels.push({ u: Math.max(z.to + 30, camX + W + 70), end: z.from - 90,
                    speed: BARREL_SPEED[0] + random() * (BARREL_SPEED[1] - BARREL_SPEED[0]) });
                z.next = state.time + BARREL_GAP[0] + random() * (BARREL_GAP[1] - BARREL_GAP[0]);
            }
        }
        for (const b of state.barrels) b.u -= b.speed * dt;
        state.barrels = state.barrels.filter(b => b.u > b.end);

        if (state.knock) {
            const k = state.knock;
            k.left -= dt;
            if (k.barrel) {   // carried back together with the barrel
                state.x = clamp(k.barrel.u + skew(state.v) - 34, k.barrel.end - 60, state.x);
                k.barrel.u -= (.28 - k.barrel.speed) * dt;
            }
            if (k.left <= 0) {
                if (k.barrel) state.barrels = state.barrels.filter(b => b !== k.barrel);
                state.knock = null;
            }
            state.anim = "idle";
            return;
        }

        let { x: dx, y: dy } = input.getMovementInput();
        const duck = ducking();
        const running = !duck && input.isRunPressed();
        state.anim = "idle";
        if (dx || dy) {
            state.dir = (dy < 0 ? "N" : dy > 0 ? "S" : "") + (dx < 0 ? "W" : dx > 0 ? "E" : "");
            const distance = (duck ? DUCK_SPEED : running ? RUN_SPEED : WALK) * dt / Math.hypot(dx, dy);
            const nx = state.x + dx * distance, nv = state.v + dy * distance;
            const px = state.x, pv = state.v;
            if (allowed(nx, state.v) && !blockedByCrate(nx)) state.x = nx;
            if (allowed(state.x, nv) && !blockedByCrate(state.x, nv)) state.v = nv;
            if (state.x !== px || state.v !== pv) state.anim = running ? "run" : "walk";
            for (const u of layout.cranes) {
                const at = u + skew(state.v);
                if (state.v > 0 && !duck && blocks(u) && Math.abs(state.x - at) < 40) {
                    bumpBack(at + (px < at ? -90 : 90));
                    damage("The crane load hit you! Hold R");
                }
            }
        }
        // Standing up underneath a load also bumps her back.
        for (const u of layout.cranes) if (state.v > 0 && !ducking() && blocks(u) && Math.abs(state.x - u - skew(state.v)) < 40) {
            bumpBack(u + skew(state.v) - 90);
            damage("The crane load hit you! Hold R");
        }
        const hit = !state.knock && state.time >= state.safe && state.v > 0 && state.z < CLEAR_HEIGHT
            && state.barrels.find(b => hop(b) < 30 && b.u - b.end > 25
                && Math.abs(b.u + skew(state.v) - state.x) < 32);
        if (hit) {
            state.knock = { left: 750, barrel: hit };
            state.jump = -1; state.z = 0;
            damage("A barrel hit you! Jump just before it");
        }
        layout.pickups.forEach((p, i) => {
            if (state.taken.has(i) || state.z > 30 || Math.hypot(state.x - p.u, state.v - p.v) > 42) return;
            state.taken.add(i);
            if (p.kind === "hammer") { state.hammer = true; say("Hammer collected"); }
            else { state.planks += 1; say(`Planks collected (${state.planks}/${PLANKS_NEEDED})`); }
            if (ready()) say("You have everything. The ship's door is open!", 2400);
            onCollect?.(snapshot());
        });
        if (state.v <= BOARD_V && ready() && !state.boarded) {
            state.boarded = true;
            onBoard?.();
        }
    }
    function snapshot() {
        return Object.freeze({ hammer: state.hammer, planks: state.planks, hearts: state.hearts, boarded: state.boarded, x: state.x, v: state.v, z: state.z });
    }
    function update(delta) {
        if (state.destroyed || state.paused || !state.started || state.boarded) return;
        let left = clamp(Number.isFinite(delta) ? delta : 0, 0, 250);
        while (left > 0 && !state.boarded) { const d = Math.min(left, 16); step(d); left -= d; }
        const target = clamp(state.x - 420, 0, END - W);
        camX += (target - camX) * (1 - Math.pow(.004, Math.min(delta, 50) / 1000));
        render();
    }

    buildScenery();
    render();
    return {
        start() { state.started = true; },
        pause() { state.paused = true; },
        resume() { state.paused = false; },
        jump() {
            if (state.destroyed || state.paused || !state.started || state.knock || state.jump >= 0) return;
            state.jump = 0;
        },
        update, render, snapshot,
        getLayout: () => layout,
        destroy() {
            if (state.destroyed) return;
            state.destroyed = true;
            scenery.width = 0; scenery.height = 0;
        }
    };
}
