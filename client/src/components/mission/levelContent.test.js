
import { describe, expect, it } from 'vitest';

import { getLevelContent } from './levelContent';

describe('getLevelContent', () => {
  it.each([
    [1, 'The Burning Trail'],
    [2, 'Ready to Sail'],
    [3, 'Into the Unknown'],
    [4, 'Behind Enemy Lines'],
    [5, 'More Than Gold'],
  ])('returns the correct title for level %i', (levelId, title) => {
    expect(getLevelContent(levelId).title).toBe(title);
  });

  it.each([1, 2, 3, 4, 5])(
    'provides complete mission content for level %i',
    (levelId) => {
      const content = getLevelContent(levelId);

      expect(content.title.trim().length).toBeGreaterThan(0);
      expect(content.briefing.trim().length).toBeGreaterThan(0);
      expect(content.objective.trim().length).toBeGreaterThan(0);

      expect(Array.isArray(content.instructions)).toBe(true);
      expect(content.instructions.length).toBeGreaterThan(0);

      for (const instruction of content.instructions) {
        expect(typeof instruction).toBe('string');
        expect(instruction.trim().length).toBeGreaterThan(0);
      }
    }
  );

  it.each([
    0,
    -1,
    6,
    1.5,
    '1',
    null,
    undefined,
    NaN,
  ])('rejects invalid levelId: %s', (levelId) => {
    expect(getLevelContent(levelId)).toBeNull();
  });
});
