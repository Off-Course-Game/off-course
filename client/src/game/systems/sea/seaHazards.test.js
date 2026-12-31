import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SEA } from "../../config/seaConfig.js";
import { UPGRADE } from "../../config/seaUpgradeConfig.js";
import { createSeaHazards, damageScale, knockVector, WAVE_SOURCE } from "./seaHazards.js";
import { createShipState, stepSteering } from "./seaRules.js";
import { parseSeaMap } from "./seaWorld.js";

const map = parseSeaMap(JSON.parse(readFileSync(new URL("../../../../public/assets/maps/sea/sea.json", import.meta.url), "utf8")));
const north = -Math.PI / 2;
const still = { x: 0, y: 0 };
const inputs = (player, extra = {}) => ({ time: 10, player, velocity: still, heading: north, region: 0, ...extra });
const STEP = 1 / 60;

// Sail north, brake as soon as a danger circle appears, and report whether it still hits.
function brakeUnderFire(region, speed, start) {
    const hazards = createSeaHazards();
    const player = { x: 576, y: start };
    const state = createShipState(100);
    state.speed = speed;
    let first = null, hits = 0;
    // Only the first strike matters: a ship that stays stopped is a target for the next one.
    for (let time = 0; time < 8 && !(first && first.left <= 0); time += STEP) {
        const braking = Boolean(first);
        const velocity = stepSteering(state, { x: 0, y: braking && state.speed > 0 ? 1 : 0 }, STEP);
        if (!braking) Object.assign(velocity, { x: 0, y: -speed });
        player.y += velocity.y * STEP;
        const { events } = hazards.update(STEP, { time, player, velocity, heading: north, region });
        if (first) hits += events.filter(e => (e.type === "boltHit" || e.type === "shellHit") && e.x === first.x && e.y === first.y).length;
        first ??= hazards.bolts[0] ?? hazards.shells[0] ?? null;
    }
    return { landed: first?.left <= 0, hits };
}

describe("Level 3 hazards", () => {
    it("counts each golden key once", () => {
        const hazards = createSeaHazards();
        const [x, y] = UPGRADE.keys[0];
        const first = hazards.update(STEP, inputs({ x, y })).events.filter(e => e.type === "key");
        expect(first.map(e => e.taken)).toEqual([1]);
        expect(hazards.update(STEP, inputs({ x, y })).events.filter(e => e.type === "key")).toEqual([]);
        expect(hazards.keysLeft).toBe(UPGRADE.keys.length - 1);
    });
    it("softens damage for a weak ship without removing it", () => {
        expect(damageScale(100)).toBe(1);
        expect(damageScale(25)).toBeLessThan(damageScale(80));
        expect(damageScale(1)).toBeGreaterThanOrEqual(.45);
    });
    it("bounces the ship away from what it hit, with a sideways nudge", () => {
        const knock = knockVector({ x: 100, y: 100 }, { x: 100, y: 60 }, north);
        expect(knock.y).toBeGreaterThan(0);
        expect(Math.abs(knock.x)).toBeGreaterThan(0);
    });
    it("uses each mine, reef contact and crate only once", () => {
        const hazards = createSeaHazards();
        const [cx, cy] = UPGRADE.crates[0];
        expect(hazards.update(STEP, inputs({ x: cx, y: cy })).events.map(e => e.type)).toEqual(["crate"]);
        expect(hazards.update(STEP, inputs({ x: cx, y: cy })).events).toEqual([]);
        const [rx, ry] = UPGRADE.reefs[0];
        expect(hazards.update(STEP, inputs({ x: rx, y: ry })).events.map(e => e.type)).toEqual(["reef"]);
        expect(hazards.update(STEP, inputs({ x: rx, y: ry })).events).toEqual([]);
        const mine = hazards.mines[0];
        const at = { x: mine.x0 + Math.sin(10 * UPGRADE.mineRate) * UPGRADE.mineSway, y: mine.y };
        expect(hazards.update(STEP, inputs(at)).events.map(e => e.type)).toEqual(["mine"]);
        expect(hazards.update(STEP, inputs(at)).events).toEqual([]);
    });
    it.each([[north, "waveRidden"], [0, "waveHit"]])("judges the giant wave by the bow direction (%s)", (heading, expected) => {
        const hazards = createSeaHazards();
        const seen = [];
        for (let time = 0; time < 6; time += STEP)
            seen.push(...hazards.update(STEP, inputs({ x: 576, y: 10000 }, { time, heading, region: 2 })).events);
        const result = seen.find(e => e.type === "waveRidden" || e.type === "waveHit");
        expect(result.from).toBe("north");
        expect(result.type).toBe(expected);
        expect(WAVE_SOURCE.north).toBe(north);
    });
    it.each([150, 220, SEA.maxSpeed])("lets a braking ship escape lightning at speed %s", speed => {
        const result = brakeUnderFire(2, speed, 10000);
        expect(result.landed).toBe(true);
        expect(result.hits).toBe(0);
    });
    it.each([150, 220, SEA.maxSpeed])("lets a braking ship escape a fort shell at speed %s", speed => {
        const result = brakeUnderFire(4, speed, 2900);
        expect(result.landed).toBe(true);
        expect(result.hits).toBe(0);
    });
    it("stops every fort near the harbor and silences the east bank after the pirate sinks", () => {
        const hazards = createSeaHazards();
        hazards.silenceEastForts();
        expect(hazards.forts.filter(f => f.silenced).every(f => f.x > 576)).toBe(true);
        expect(hazards.forts.some(f => !f.silenced)).toBe(true);
        for (let time = 0; time < 5; time += STEP)
            expect(hazards.update(STEP, inputs({ x: 576, y: UPGRADE.safeHarborY - 10 }, { time, region: 4 })).events).toEqual([]);
    });
    it("never places a mine, reef or crate inside solid scenery", () => {
        const solid = [...map.rocks, ...map.land, ...map.harbor, ...map.bridge.blockers];
        for (const [x, y] of [...UPGRADE.reefs, ...UPGRADE.mines, ...UPGRADE.crates, ...UPGRADE.keys])
            expect(solid.some(o => x > o.x && x < o.x + o.width && y > o.y && y < o.y + o.height), `${x},${y}`).toBe(false);
    });
    it("makes full sails faster and bailing slower", () => {
        const run = input => {
            const state = createShipState(100);
            for (let i = 0; i < 180; i++) stepSteering(state, input, STEP);
            return state.speed;
        };
        const cruise = run({ x: 0, y: -1 });
        expect(run({ x: 0, y: -1, boost: true })).toBeGreaterThan(cruise * 1.3);
        expect(run({ x: 0, y: -1, bail: true })).toBeLessThan(cruise * .8);
    });
});
