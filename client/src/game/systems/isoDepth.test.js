import { describe, it, expect } from 'vitest';
import { isBehind, sortStatic, actorDepth } from './isoDepth.js';

const box = (x, y, w = 1, h = 1) => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const rect = { left: 0, right: 10, top: 0, bottom: 10 };

describe('level 4 isometric depth', () => {
    it('orders two footprints along the tile axes', () => {
        expect(isBehind(box(0, 0), box(2, 0))).toBe(true);
        expect(isBehind(box(2, 0), box(0, 0))).toBe(false);
    });
    it('gives the nearer object a higher depth', () => {
        const near = { box: box(3, 0), rect };
        const far = { box: box(0, 0), rect };
        sortStatic([near, far]);
        expect(near.depth).toBeGreaterThan(far.depth);
    });
    it('places the player between a far object and a near one', () => {
        const items = [{ box: box(0, 0), rect }, { box: box(4, 0), rect }];
        sortStatic(items);
        const depth = actorDepth(items, box(2, 0, .3, .3), rect);
        expect(depth).toBeGreaterThan(items[0].depth);
        expect(depth).toBeLessThan(items[1].depth);
    });
});
