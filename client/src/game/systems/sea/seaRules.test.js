import { describe, it, expect } from "vitest";
import { SEA } from "../../config/seaConfig.js";
import { applyCannonHit, bearing, createShipState, damageShip, dockingStatus, frameIndex, hullFootprint, speedFactor, stepSteering, stepSurvival, trafficPose, waterSpeedFactor } from "./seaRules.js";

describe("Level 3 — V0.3 gameplay rules", () => {
    it("validates saved integrity and does not mutate previous attempts", () => {
        for (const bad of [null, undefined, 0, 101, -1, NaN, "85"]) expect(() => createShipState(bad)).toThrow();
        const initial = { shipIntegrity: 85 }; const state = createShipState(initial.shipIntegrity);
        damageShip(state, 10); state.water = 70; applyCannonHit(state);
        expect(initial.shipIntegrity).toBe(85);
        expect(createShipState(initial.shipIntegrity)).toMatchObject({ integrity: 85, water: 0, cannonHits: 0, destroyed: false });
    });
    it("uses strict water boundaries from the revised design", () => {
        expect([0, 30, 30.01, 60, 60.01, 80, 80.01, 100].map(waterSpeedFactor)).toEqual([1, 1, .75, .75, .48, .48, 0, 0]);
    });
    it("spins at critical flooding without translating, and bails back to propulsion", () => {
        const s = createShipState(85); s.water = 85; s.speed = 150; const heading = s.heading;
        expect(stepSteering(s, { x: 0, y: -1 }, .5)).toEqual({ x: 0, y: 0 });
        expect(s.heading).not.toBe(heading); expect(s.speed).toBe(0);
        const hp = s.integrity;
        stepSurvival(s, 1, { bail: true, waterIn: SEA.whirlWater });
        expect(s.water).toBeLessThan(80); expect(s.integrity).toBeLessThanOrEqual(hp);
        expect(speedFactor(s)).toBeGreaterThan(0);
        expect(Math.hypot(...Object.values(stepSteering(s, { x: 0, y: -1 }, .3)))).toBeGreaterThan(0);
    });
    it("fails immediately at 100 percent water and cannot resurrect", () => {
        const s = createShipState(100); s.water = 99;
        stepSurvival(s, 1, { waterIn: 2 }); expect(s).toMatchObject({ destroyed: true, integrity: 0, water: 100 });
        stepSurvival(s, 1, { bail: true }); expect(s.destroyed).toBe(true);
    });
    it("requires five actual cannon hits for any valid starting integrity", () => {
        for (const initial of [1, 25, 85, 100]) {
            const s = createShipState(initial);
            for (let n = 1; n < 5; n++) { expect(applyCannonHit(s)).toBe(true); expect(s.destroyed).toBe(false); expect(s.cannonHits).toBe(n); }
            expect(applyCannonHit(s)).toBe(true); expect(s).toMatchObject({ destroyed: true, integrity: 0, cannonHits: 5 });
            expect(applyCannonHit(s)).toBe(false); expect(s.cannonHits).toBe(5);
        }
    });
    it("still allows environmental damage and never heals by bailing", () => {
        const s = createShipState(25); damageShip(s, 5); s.water = 50; stepSurvival(s, 1, { bail: true });
        expect(s.integrity).toBeLessThan(20); expect(s.water).toBe(13);
        damageShip(s, 100); expect(s.destroyed).toBe(true);
    });
    it("accelerates quickly, turns and brakes", () => {
        const s = createShipState(100); stepSteering(s, { x: 0, y: -1 }, 1.5);
        expect(s.speed).toBe(SEA.maxSpeed);
        const initial = s.heading; stepSteering(s, { x: 1, y: 0 }, .1); expect(s.heading).toBeGreaterThan(initial);
        stepSteering(s, { x: 0, y: 1 }, 1); expect(s.speed).toBe(0);
    });
    it("maps the north-based compass and corresponding ship frames", () => {
        expect([bearing(0, 0, { x: 0, y: -1 }), bearing(0, 0, { x: 1, y: 0 }), bearing(0, 0, { x: 0, y: 1 }), bearing(0, 0, { x: -1, y: 0 })]).toEqual([0, 90, 180, 270]);
        expect(SEA.directionFrames[frameIndex(-Math.PI / 2)]).toBe(6);
        expect(hullFootprint(Math.PI / 2).height).toBeCloseTo(SEA.hullWidth);
    });
    it("allows forward and reverse docking, rejects wrong alignment, speed and flooding", () => {
        const s = createShipState(85), dock = { x: 0, y: 0, width: 190, height: 225, axis: Math.PI / 2 }, p = { x: 95, y: 112, vx: 0, vy: 0 };
        expect(dockingStatus(s, p, dock)).toBe("Ready"); s.heading = Math.PI / 2;
        expect(dockingStatus(s, p, dock)).toBe("Ready"); s.heading = 0;
        expect(dockingStatus(s, p, dock)).toContain("Align"); s.heading = Math.PI / 2;
        expect(dockingStatus(s, { ...p, x: 1 }, dock)).toContain("Enter");
        expect(dockingStatus(s, { ...p, vy: 80 }, dock)).toBe("Reduce speed"); s.water = 81;
        expect(dockingStatus(s, p, dock)).toBe("Critical ship condition");
    });
    it("keeps peaceful ship motion on its authored path and reverses at the endpoint", () => {
        const route = { x: 100, y: 200, endX: 900, endY: 200, speed: 100, phase: 0 };
        expect(trafficPose(route, 0)).toMatchObject({ x: 100, y: 200 });
        expect(trafficPose(route, 4)).toMatchObject({ x: 500, y: 200 });
        expect(trafficPose(route, 8)).toMatchObject({ x: 900, y: 200 });
        expect(trafficPose(route, 12)).toMatchObject({ x: 500, y: 200 });
        expect(Math.abs(trafficPose(route, 12).heading)).toBeCloseTo(Math.PI);
    });
});
