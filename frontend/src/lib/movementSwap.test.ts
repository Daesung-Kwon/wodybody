import { describe, expect, it } from 'vitest';
import { getMovement, getPoolWod } from './catalog';
import {
    applyStoredSwaps,
    applySwapConversion,
    baseMovesFromWod,
    compactMeasure,
    persistSwaps,
    readStoredSwaps,
    swapMove,
    visibleSwaps,
} from './movementSwap';
import { wodIdFor } from './wodPool';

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

    it('does not leak a swap into another WOD or timer payload', () => {
        localStorage.clear();
        const first = getPoolWod(1, 'bodyweight');
        const second = getPoolWod(2, 'bodyweight');
        expect(first && second).toBeTruthy();
        const firstMoves = baseMovesFromWod(first!, 'ko');
        const swap = getMovement(firstMoves[0].movementId)?.swaps[0];
        expect(swap).toBeTruthy();
        const swapped = swapMove(firstMoves, 0, swap!, 'ko');
        persistSwaps('2026-12-21', 'bodyweight', wodIdFor(first!), swapped);

        const leaked = applyStoredSwaps(
            baseMovesFromWod(second!, 'ko'),
            readStoredSwaps('2026-12-21', 'bodyweight', wodIdFor(second!)),
            'ko',
        );
        expect(leaked.every((move) => !move.swapped)).toBe(true);
        expect(leaked[0].movementId).toBe(second!.movements[0].movementId);

        const restored = applyStoredSwaps(
            baseMovesFromWod(first!, 'ko'),
            readStoredSwaps('2026-12-21', 'bodyweight', wodIdFor(first!)),
            'ko',
        );
        expect(restored[0].swapped).toBe(true);
        expect(restored[0].originalId).toBe(first!.movements[0].movementId);
    });

    it('filters alternatives already present in the current WOD', () => {
        const movement = getMovement('squat-jump');
        expect(movement).toBeTruthy();
        const visible = visibleSwaps(movement!.swaps, ['squat-jump', 'reverse-lunge', 'push-up']);
        expect(visible.map((swap) => swap.targetId)).toEqual(['air-squat']);
        expect(visible[0].reason.ko).toMatch(/층간소음|점프/);
    });

    it('keeps units on compact movement measures', () => {
        expect(compactMeasure('12회', 'ko')).toBe('12회');
        expect(compactMeasure('30초', 'ko')).toBe('30초');
        expect(compactMeasure('총 20회 좌우 각 10회', 'ko')).toBe('총 20회');
        expect(compactMeasure('12 reps', 'en')).toBe('12 reps');
        expect(compactMeasure('30 sec', 'en')).toBe('30s');
    });
});
