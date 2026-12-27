// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { hudCoverage } from './seaHudCover.js';

const box = (top, height) => ({ getBoundingClientRect: () => ({ top, height, bottom: top + height }) });

describe('HUD coverage', () => {
    it('is zero without the shared HUD (sandbox)', () => {
        assert.equal(hudCoverage(box(0, 720), 540, { querySelector: () => null }), 0);
    });
    it('converts the hidden part of the canvas into game pixels', () => {
        assert.equal(hudCoverage(box(40, 720), 540, { querySelector: () => box(562, 198) }), 149);
    });
});
