// Level 3 hazards: pure rules, no Phaser objects. Deterministic and driven only by gameplay time.
import { UPGRADE as U } from "../../config/seaUpgradeConfig.js";
import { clamp, hullFootprint, wrapAngle } from "./seaRules.js";

export const WAVE_SOURCE = Object.freeze({ north: -Math.PI / 2, west: Math.PI, east: 0 });

// A weak ship from level 2 takes lighter hits, so the level stays winnable.
export const damageScale = initial => clamp(.45 + .55 * initial / 100, .45, 1);

export function circleTouchesHull(cx, cy, radius, player, heading) {
    const { width, height } = hullFootprint(heading);
    const dx = cx - clamp(cx, player.x - width / 2, player.x + width / 2);
    const dy = cy - clamp(cy, player.y - height / 2, player.y + height / 2);
    return dx * dx + dy * dy <= radius * radius;
}

// Push away from the obstacle. A head-on crash also gets a sideways nudge so the ship slides past.
export function knockVector(player, source, heading, speed = U.knockSpeed) {
    let x = player.x - source.x, y = player.y - source.y;
    const length = Math.hypot(x, y) || 1;
    x /= length; y /= length;
    const fx = Math.cos(heading), fy = Math.sin(heading);
    const side = (-fy * x + fx * y) >= 0 ? 1 : -1;
    x += -fy * side * .55; y += fx * side * .55;
    const n = Math.hypot(x, y) || 1;
    return { x: x / n * speed, y: y / n * speed, left: U.knockSeconds };
}

export function createSeaHazards() {
    const reefs = U.reefs.map(([x, y], id) => ({ id, x, y, restUntil: 0 }));
    const mines = U.mines.map(([x, y], id) => ({ id, x0: x, x, y, alive: true }));
    const crates = U.crates.map(([x, y], id) => ({ id, x, y, alive: true, heal: U.crateHeal }));
    const keys = U.keys.map(([x, y], id) => ({ id, x, y, alive: true }));
    const forts = U.forts.map(([x, y], id) => ({ id, x, y, ready: 0, silenced: false }));
    let wave = null, waveClock = U.wavePeriod - U.waveFirst, waveCount = 0;
    let boltClock = U.boltPeriod - U.boltFirst, boltCount = 0;
    let bolts = [], shells = [];

    function addLoot(x, y) { crates.push({ id: crates.length, x, y, alive: true, heal: U.lootHeal, loot: true }); }
    // Sinking the pirate silences the forts on the east bank.
    function silenceEastForts() { for (const f of forts) if (f.x > 576) f.silenced = true; }

    function update(dt, { time, player, velocity, heading, region, fortsActive = true }) {
        const events = [];
        let warning = "";
        for (const reef of reefs) {
            if (time < reef.restUntil || !circleTouchesHull(reef.x, reef.y, U.reefRadius, player, heading)) continue;
            reef.restUntil = time + U.reefRest;
            events.push({ type: "reef", x: reef.x, y: reef.y, damage: U.reefDamage, slow: .5, message: "Hidden reef! Watch for white foam" });
        }
        for (const mine of mines) {
            if (!mine.alive) continue;
            mine.x = mine.x0 + Math.sin(time * U.mineRate + mine.id * 1.9) * U.mineSway;
            if (!circleTouchesHull(mine.x, mine.y, U.mineRadius, player, heading)) continue;
            mine.alive = false;
            events.push({ type: "mine", x: mine.x, y: mine.y, damage: U.mineDamage, slow: .3, message: "Sea mine!" });
        }
        for (const crate of crates) {
            if (!crate.alive || !circleTouchesHull(crate.x, crate.y, U.crateRadius, player, heading)) continue;
            crate.alive = false;
            events.push({ type: "crate", x: crate.x, y: crate.y, heal: crate.heal, message: "Repair supplies recovered" });
        }

        for (const key of keys) {
            if (!key.alive || !circleTouchesHull(key.x, key.y, U.keyRadius, player, heading)) continue;
            key.alive = false;
            const taken = keys.filter(k => !k.alive).length;
            events.push({ type: "key", x: key.x, y: key.y, taken, message: `Golden key ${taken}/${keys.length}!` });
        }

        // Giant waves and lightning: storm region only.
        if (region === 2) {
            waveClock += dt;
            if (!wave && waveClock >= U.wavePeriod) {
                wave = { from: U.waveOrder[waveCount++ % U.waveOrder.length], left: U.waveWarning };
                waveClock = 0;
                events.push({ type: "waveWarning", from: wave.from });
            }
            boltClock += dt;
            if (boltClock >= U.boltPeriod) {
                boltClock = 0;
                const jitter = ((boltCount * 97) % 141) - 70;
                bolts.push({ id: boltCount++, x: player.x + velocity.x * U.boltLead + jitter, y: player.y + velocity.y * U.boltLead, left: U.boltWarning });
            }
        } else { wave = null; waveClock = U.wavePeriod - U.waveFirst; boltClock = U.boltPeriod - U.boltFirst; bolts = []; }

        if (wave) {
            wave.left -= dt;
            const source = WAVE_SOURCE[wave.from];
            const facing = Math.abs(wrapAngle(heading - source)) <= U.waveFacing;
            const side = { north: "AHEAD — point your bow UP", west: "on the LEFT — turn your bow LEFT", east: "on the RIGHT — turn your bow RIGHT" }[wave.from];
            warning = facing ? "Good! Hold your bow there until the wave passes" : `Giant wave ${side}`;
            if (wave.left <= 0) {
                if (facing) events.push({ type: "waveRidden", from: wave.from, message: "Perfect! You rode the wave" });
                else events.push({ type: "waveHit", from: wave.from, damage: U.waveDamage, water: U.waveWater,
                    push: { x: -Math.cos(source) * U.wavePush, y: -Math.sin(source) * U.wavePush, left: U.knockSeconds * 1.6 },
                    message: "The wave broke over the deck! Hold R to bail" });
                wave = null; warning = "";
            }
        }

        for (const bolt of bolts) {
            bolt.left -= dt;
            if (bolt.left > 0) continue;
            events.push({ type: "bolt", x: bolt.x, y: bolt.y });
            if (circleTouchesHull(bolt.x, bolt.y, U.boltRadius, player, heading))
                events.push({ type: "boltHit", x: bolt.x, y: bolt.y, damage: U.boltDamage, message: "Lightning strike!" });
        }
        bolts = bolts.filter(b => b.left > 0);

        if (region === 4 && fortsActive && player.y > U.safeHarborY) {
            for (const fort of forts) {
                if (fort.silenced || Math.abs(fort.y - player.y) > U.fortRange) continue;
                if (!fort.ready) fort.ready = time + .6 + (fort.id % 3) * .7;
                if (time < fort.ready) continue;
                fort.ready = time + U.fortPeriod;
                shells.push({ fx: fort.x, fy: fort.y, x: clamp(player.x + velocity.x * 1.05, 120, 1032),
                    y: player.y + velocity.y * 1.05, left: U.fortWarning });
                events.push({ type: "fortFire", x: fort.x, y: fort.y });
            }
            if (shells.length && !warning) warning = "Fort cannons! Steer out of the red circles";
        }
        for (const shell of shells) {
            shell.left -= dt;
            if (shell.left > 0) continue;
            events.push({ type: "shell", x: shell.x, y: shell.y });
            if (circleTouchesHull(shell.x, shell.y, U.fortRadius, player, heading))
                events.push({ type: "shellHit", x: shell.x, y: shell.y, damage: U.fortDamage, water: U.fortWater, message: "Hit by the fort cannons!" });
        }
        shells = shells.filter(s => s.left > 0);
        return { events, warning };
    }
    return { update, addLoot, silenceEastForts, reefs, mines, crates, forts, keys,
        get keysLeft() { return keys.filter(k => k.alive).length; },
        get wave() { return wave; }, get bolts() { return bolts; }, get shells() { return shells; } };
}
