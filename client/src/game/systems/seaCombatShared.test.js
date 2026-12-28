import { describe, expect, it } from "vitest";
import { createTimingSystem } from "./timingSystem.js";
import { createProjectileSystem, segmentHit } from "./projectileSystem.js";

describe("Proposed shared timing/projectiles", () => {
    it("computes center accuracy, one completion, and pause", () => {
        const t = createTimingSystem(); let completions = 0, attempts = 0;
        t.start({ speed: 1, targetStart: .5, targetEnd: .9, requiredHits: 1, onAttempt: () => attempts++, onComplete: () => completions++ });
        t.update(.7); t.pause(); t.update(1); expect(t.attempt()).toBeNull();
        t.resume(); const result = t.attempt(); expect(result.success).toBe(true); expect(result.accuracy).toBeCloseTo(1);
        expect(t.attempt()).toBeNull(); expect(completions).toBe(1); expect(attempts).toBe(1);
    });
    it("reports a miss without completing", () => {
        const t = createTimingSystem(); let complete = false;
        t.start({ speed: 1, targetStart: .5, targetEnd: .9, requiredHits: 1, onAttempt: () => {}, onComplete: () => { complete = true; } });
        expect(t.attempt()).toMatchObject({ success: false, accuracy: 0 }); expect(complete).toBe(false);
    });
    it("detects a swept impact and rejects a miss", () => {
        const b = { left: 40, right: 50, top: -5, bottom: 5 };
        expect(segmentHit(0, 0, 100, 0, b)).toBeCloseTo(.4); expect(segmentHit(0, 10, 100, 0, b)).toBeNull();
    });
    it("hits the nearest obstacle once, even at high speed", () => {
        let destroyed = 0, hits = [];
        const make = () => ({ setStrokeStyle() { return this; }, setDepth() { return this; }, setPosition() {}, destroy() { destroyed++; } });
        const scene = { add: { circle: make }, physics: { world: { bounds: { x: 0, y: -50, right: 1000, bottom: 50 } } } };
        const s = createProjectileSystem({ scene });
        const target = x => ({ body: { left: x, right: x + 10, top: -5, bottom: 5, enable: true } });
        const wall = target(30), enemy = target(70);
        s.spawn({ x: 0, y: 0, direction: { x: 1, y: 0 }, speed: 1000, maxDistance: 500, lifetimeMs: 1000, targets: [enemy, wall], onHit: ({ target }) => hits.push(target) });
        s.pause(); s.update(.1); expect(hits).toHaveLength(0); s.resume(); s.update(.1); s.update(.1);
        expect(hits).toEqual([wall]); expect(destroyed).toBe(1); s.destroy();
    });
});
