// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { playHarborCelebration, fireworkPlan, CELEBRATION_MS } from './seaCelebration.js';

function fixture() {
    const objects = [], tweens = [];
    const object = () => {
        const o = { destroyed: 0 };
        for (const m of ['setDepth', 'setScrollFactor', 'setOrigin', 'setAlpha', 'setScale', 'clear', 'fillStyle', 'fillCircle', 'fillEllipse', 'lineStyle', 'lineBetween']) o[m] = () => o;
        o.destroy = () => o.destroyed++;
        objects.push(o);
        return o;
    };
    const scene = {
        scale: { width: 960, height: 540 },
        add: { graphics: object, text: object },
        tweens: { add(config) { const tween = { ...config, stopped: false, stop() { this.stopped = true; } }; tweens.push(tween); return tween; } },
    };
    return { scene, objects, tweens };
}
const dock = { x: 500, y: 300, width: 128, height: 220 };

describe('Harbor arrival celebration', () => {
    it('keeps every firework on screen', () => {
        for (const shot of fireworkPlan(960, 540)) assert.ok(shot.x > 0 && shot.x < 960 && shot.y > 0 && shot.y < 540);
    });
    it('reports completion once the show ends, popping each firework once', () => {
        const f = fixture(); let done = 0; const bursts = [];
        playHarborCelebration(f.scene, dock, () => done++, i => bursts.push(i));
        const [tween] = f.tweens;
        assert.equal(tween.duration, CELEBRATION_MS);
        for (let p = 0; p <= 1; p += .02) { tween.targets.progress = p; tween.onUpdate(); }
        assert.equal(done, 0);
        tween.onComplete();
        assert.equal(done, 1);
        assert.deepEqual(bursts, [...new Set(bursts)]);
        assert.equal(bursts.length, 9);
    });
    it('can be cancelled on exit without completing the level', () => {
        const f = fixture(); let done = 0;
        const cleanup = playHarborCelebration(f.scene, dock, () => done++);
        cleanup(); cleanup();
        f.tweens[0].onComplete();
        assert.equal(done, 0);
        assert.equal(f.tweens[0].stopped, true);
        assert.ok(f.objects.every(o => o.destroyed === 1));
    });
});
