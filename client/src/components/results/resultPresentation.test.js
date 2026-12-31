import { describe, expect, it } from 'vitest';

import { getPerformanceSummary } from './resultPresentation';

describe('getPerformanceSummary', () => {
    it.each([
        [
            1,
            { score: 150, stones: 3 },
            ['score', 'stones'],
            ['150', '3'],
        ],
        [
            2,
            {
                shipIntegrity: 85,
                waterLevel: 10,
                shipReady: true,
            },
            ['shipIntegrity', 'waterLevel', 'shipReady'],
            ['85%', '10%', 'Yes'],
        ],
        [
            3,
            { shipIntegrity: 75 },
            ['shipIntegrity'],
            ['75%'],
        ],
        [
            4,
            { mapCollected: true },
            ['mapCollected'],
            ['Yes'],
        ],
        [
            5,
            {
                objectiveCompleted: true,
            },
            ['objectiveCompleted'],
            ['Yes'],
        ],
    ])(
        'formats the correct metrics for level %i',
        (levelId, metrics, keys, values) => {
            const summary = getPerformanceSummary(levelId, metrics);

            expect(summary.map((metric) => metric.key))
                .toEqual(keys);

            expect(summary.map((metric) => metric.displayValue))
                .toEqual(values);
        }
    );

    it('preserves zero values', () => {
        const summary = getPerformanceSummary(1, {
            score: 0,
            stones: 0,
        });

        expect(summary.map((metric) => metric.displayValue))
            .toEqual(['0', '0']);
    });

    it('formats false boolean values correctly', () => {
        const summary = getPerformanceSummary(4, {
            mapCollected: false,
        });

        expect(summary[0].displayValue).toBe('No');
    });

    it('handles missing metrics without inventing values', () => {
        const summary = getPerformanceSummary(1, {});

        expect(summary.map((metric) => metric.displayValue))
            .toEqual(['Unavailable', 'Unavailable']);
    });

    it('handles missing metrics objects', () => {
        const summary = getPerformanceSummary(3);

        expect(summary[0].displayValue)
            .toBe('Unavailable');
    });

    it('rejects invalid numeric values', () => {
        const summary = getPerformanceSummary(1, {
            score: NaN,
            stones: '3',
        });

        expect(summary.map((metric) => metric.displayValue))
            .toEqual(['Unavailable', 'Unavailable']);
    });

    it('rejects invalid boolean values', () => {
        const summary = getPerformanceSummary(4, {
            mapCollected: 'true',
        });

        expect(summary[0].displayValue)
            .toBe('Unavailable');
    });

    it('ignores unrelated metrics', () => {
        const summary = getPerformanceSummary(3, {
            shipIntegrity: 85,
            score: 150,
            duration: 120,
        });

        expect(summary).toHaveLength(1);
        expect(summary[0].key).toBe('shipIntegrity');
    });

    it.each([0, -1, 6, 1.5, '1', null, undefined, NaN])(
        'rejects invalid levelId: %s',
        (levelId) => {
            expect(getPerformanceSummary(levelId, {}))
                .toEqual([]);
        }
    );
});


describe('Metric value boundaries', () => {
    it.each([-1, 101, 150, NaN, Infinity])(
        'rejects an invalid percentage: %s',
        (value) => {
            const summary = getPerformanceSummary(3, {
                shipIntegrity: value,
            });

            expect(summary[0].displayValue)
                .toBe('Unavailable');
        }
    );

    it.each([0, 100, 75.5])(
        'preserves a valid percentage: %s',
        (value) => {
            const summary = getPerformanceSummary(3, {
                shipIntegrity: value,
            });

            expect(summary[0].displayValue)
                .toBe(`${value}%`);
        }
    );

    it.each([-1, 2.5, NaN, Infinity])(
        'rejects an invalid counter: %s',
        (value) => {
            const summary = getPerformanceSummary(1, {
                score: value,
                stones: value,
            });

            expect(
                summary.map((metric) => metric.displayValue)
            ).toEqual(['Unavailable', 'Unavailable']);
        }
    );

    it('rejects invalid water level values', () => {
        const summary = getPerformanceSummary(2, {
            shipIntegrity: 85,
            waterLevel: 120,
            shipReady: true,
        });

        expect(summary.map((metric) => metric.displayValue))
            .toEqual(['85%', 'Unavailable', 'Yes']);
    });

    it('rejects invalid final objective metrics', () => {
        const summary = getPerformanceSummary(5, {
            objectiveCompleted: 'true',
        });

        expect(summary[0].displayValue)
            .toBe('Unavailable');
    });
    it('supports historical Level 5 results without displaying puzzle counts', () => {
        const summary = getPerformanceSummary(5, {
            puzzlesSolved: 4,
            puzzleProgress: 100,
            treasureReady: true,
        });

        expect(summary).toHaveLength(1);
        expect(summary[0].key).toBe('objectiveCompleted');
        expect(summary[0].displayValue).toBe('Yes');
    });
});
