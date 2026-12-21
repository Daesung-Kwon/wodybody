import { describe, expect, it } from 'vitest';
import { getMovement, getPoolWod } from './catalog';
import { applySwapConversion, baseMovesFromWod, swapMove } from './movementSwap';

describe('movement swap unit conversion', () => {
    it('keeps reps when the multiplier is 1', () => {
        const converted = applySwapConversion(
            { value: 10, unit: 'reps', repsLabel: '10회' },
            {
                targetId: 'air-squat',
                reason: { ko: '대체', en: 'Swap' },
                repMultiplier: 1,
                unit: 'reps',
                conversion: 'same',
            },
            'ko',
        );
        expect(converted).toEqual({ value: 10, unit: 'reps', displayValue: '10회' });
    });

    it('converts reps to a fixed 30 second hold', () => {
        const converted = applySwapConversion(
            { value: 12, unit: 'reps', repsLabel: '12회' },
            {
                targetId: 'wall-sit',
                reason: { ko: '힘들 때', en: 'Hard' },
                repMultiplier: 1,
                unit: 'seconds',
                fixedSeconds: 30,
                conversion: 'fixed',
            },
            'ko',
        );
        expect(converted.unit).toBe('seconds');
        expect(converted.value).toBe(30);
        expect(converted.displayValue).toBe('30초');
    });

    it('applies a catalog swap onto the active move list', () => {
        const plank = getMovement('plank');
        const secondsSwap = plank?.swaps.find((swap) => swap.unit === 'seconds' && swap.fixedSeconds === 30);
        expect(secondsSwap).toBeTruthy();
        const wod = getPoolWod(1, 'bodyweight');
        expect(wod).toBeTruthy();
        const moves = baseMovesFromWod(wod!, 'en').map((move, index) => (
            index === 0
                ? { ...move, movementId: 'plank', originalId: 'plank', unit: 'seconds' as const, value: 30, displayValue: '30 sec' }
                : move
        ));
        const next = swapMove(moves, 0, secondsSwap!, 'en');
        expect(next[0].swapped).toBe(true);
        expect(next[0].unit).toBe('seconds');
        expect(next[0].value).toBe(30);
        expect(next[0].displayValue).toBe('30 sec');
    });
});
