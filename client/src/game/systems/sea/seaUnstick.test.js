// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { pushOutOfSolids } from './seaUnstick.js';

const world = { width: 1152, height: 20480 };
const rock = { left: 300, right: 364, top: 500, bottom: 540 };

describe('Hull push-out from solid obstacles', () => {
    it('leaves a ship in open water alone', () => {
        assert.equal(pushOutOfSolids({ x: 200, y: 520, width: 40, height: 90 }, [rock], world), null);
    });
    it('pushes back to the same side when turning widens the hull into a rock', () => {
        const p = pushOutOfSolids({ x: 278, y: 520, width: 90, height: 40 }, [rock], world);
        assert.deepEqual(p, { x: 255, y: 520 });
    });
    it('never pushes the hull outside the map', () => {
        const edge = { left: 30, right: 90, top: 500, bottom: 540 };
        const p = pushOutOfSolids({ x: 46, y: 520, width: 90, height: 40 }, [edge], world);
        assert.ok(p.x - 45 >= 0 && p.x + 45 <= world.width);
        assert.ok(p.y + 20 <= edge.top || p.y - 20 >= edge.bottom || p.x - 45 >= edge.right);
    });
});
