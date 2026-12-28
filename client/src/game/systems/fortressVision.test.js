import { describe, it, expect } from 'vitest';
import { canSee, rayDistance, VIEW_RANGE } from './fortressVision.js';

const guard = { x: 0, y: 0, dx: 1, dy: 0 };
const wall = { x0: 1, y0: -.5, x1: 1.5, y1: .5 };

describe('level 4 guard vision', () => {
    it('sees a player ahead and within range', () => {
        expect(canSee(guard, { x: 2, y: 0 }, [])).toBe(true);
    });
    it('does not see beyond the view range', () => {
        expect(canSee(guard, { x: VIEW_RANGE + .1, y: 0 }, [])).toBe(false);
    });
    it('does not see behind or far to the side', () => {
        expect(canSee(guard, { x: -2, y: 0 }, [])).toBe(false);
        expect(canSee(guard, { x: 1, y: 2 }, [])).toBe(false);
    });
    it('does not see a player hiding behind cover', () => {
        expect(canSee(guard, { x: 3, y: 0 }, [wall])).toBe(false);
    });
    it('sees a player standing in front of cover', () => {
        expect(canSee(guard, { x: .8, y: 0 }, [wall])).toBe(true);
    });
    it('cuts the ray at the first obstacle', () => {
        expect(rayDistance(0, 0, 1, 0, 4, [wall])).toBe(1);
    });
});
