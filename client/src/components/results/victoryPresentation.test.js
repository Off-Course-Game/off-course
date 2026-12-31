import { describe, expect, it } from 'vitest';

import {
    isVictoryConfirmed,
    getVictorySummary,
} from './victoryPresentation';

function createProgress() {
    return {
        currentLevel: 5,
        completedLevels: [1, 2, 3, 4, 5],
        gameCompleted: true,

        shipState: {
            shipIntegrity: 85,
        },

        levelResults: [
            {
                levelId: 1,
                metrics: { score: 150, stones: 3 },
            },
            {
                levelId: 2,
                metrics: {
                    shipIntegrity: 85,
                    waterLevel: 10,
                    shipReady: true,
                },
            },
            {
                levelId: 3,
                metrics: { shipIntegrity: 75 },
            },
            {
                levelId: 4,
                metrics: { mapCollected: true },
            },
            {
                levelId: 5,
                metrics: {
                    objectiveCompleted: true,
                },
            },
        ],
    };
}

describe('isVictoryConfirmed', () => {
    it('accepts confirmed game completion', () => {
        expect(
            isVictoryConfirmed(createProgress())
        ).toBe(true);
    });

    it('rejects an unfinished game', () => {
        const progress = createProgress();
        progress.gameCompleted = false;

        expect(isVictoryConfirmed(progress)).toBe(false);
    });

    it('rejects missing progress', () => {
        expect(isVictoryConfirmed(undefined)).toBe(false);
    });

    it('rejects an invalid current level', () => {
        const progress = createProgress();
        progress.currentLevel = 6;

        expect(isVictoryConfirmed(progress)).toBe(false);
    });

    it('rejects missing completed levels', () => {
        const progress = createProgress();
        progress.completedLevels = [1, 2, 3, 4];

        expect(isVictoryConfirmed(progress)).toBe(false);
    });

    it('rejects duplicate completed levels', () => {
        const progress = createProgress();
        progress.completedLevels = [1, 2, 3, 4, 4];

        expect(isVictoryConfirmed(progress)).toBe(false);
    });

    it('rejects missing saved results', () => {
        const progress = createProgress();
        progress.levelResults.pop();

        expect(isVictoryConfirmed(progress)).toBe(false);
    });

    it('rejects duplicate saved results', () => {
        const progress = createProgress();
        progress.levelResults[4].levelId = 4;

        expect(isVictoryConfirmed(progress)).toBe(false);
    });
});

describe('getVictorySummary', () => {
    it('returns null before confirmed completion', () => {
        const progress = createProgress();
        progress.gameCompleted = false;

        expect(getVictorySummary(progress)).toBeNull();
    });

    it('returns the three confirmed achievements', () => {
        const summary = getVictorySummary(createProgress());

        expect(
            summary.achievements.map((item) => item.key)
        ).toEqual(['levels', 'map', 'objective']);
    });

    it('returns the saved final metrics', () => {
        const summary = getVictorySummary(createProgress());

        expect(
            summary.metrics.map((item) => item.displayValue)
        ).toEqual(['5/5', '150', '75%']);
    });

    it('uses level 3 integrity instead of shipState', () => {
        const summary = getVictorySummary(createProgress());

        expect(
            summary.metrics.find(
                (item) => item.key === 'shipIntegrity'
            ).displayValue
        ).toBe('75%');
    });

    it('does not invent missing metric values', () => {
        const progress = createProgress();
        delete progress.levelResults[0].metrics.score;

        const summary = getVictorySummary(progress);

        expect(
            summary.metrics.find(
                (item) => item.key === 'score'
            ).displayValue
        ).toBe('Unavailable');
    });

    it('preserves a saved score of zero', () => {
        const progress = createProgress();
        progress.levelResults[0].metrics.score = 0;

        const summary = getVictorySummary(progress);

        expect(
            summary.metrics.find(
                (item) => item.key === 'score'
            ).displayValue
        ).toBe('0');
    });

    it('does not claim an unconfirmed achievement', () => {
        const progress = createProgress();
        progress.levelResults[3].metrics.mapCollected = false;

        const summary = getVictorySummary(progress);

        expect(
            summary.achievements.map((item) => item.key)
        ).not.toContain('map');
    });

    it('rejects an invalid integrity percentage', () => {
        const progress = createProgress();
        progress.levelResults[2].metrics.shipIntegrity = 120;

        const summary = getVictorySummary(progress);

        expect(
            summary.metrics.find(
                (item) => item.key === 'shipIntegrity'
            ).displayValue
        ).toBe('Unavailable');
    });
});
