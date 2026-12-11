import { describe, expect, it } from 'vitest';
import { difficultyLabel, intensityLabel } from './workoutLabels';

describe('workout display labels', () => {
    it('maps known difficulty and intensity values to Korean', () => {
        expect(difficultyLabel('beginner')).toBe('초급');
        expect(difficultyLabel('intermediate')).toBe('중급');
        expect(difficultyLabel('advanced')).toBe('고급');
        expect(intensityLabel('easy')).toBe('쉬움');
        expect(intensityLabel('moderate')).toBe('보통');
        expect(intensityLabel('hard')).toBe('어려움');
    });

    it('falls back to the raw value when the code is unknown', () => {
        expect(difficultyLabel('elite')).toBe('elite');
        expect(intensityLabel('max')).toBe('max');
    });

    it('returns null for an empty value', () => {
        expect(difficultyLabel(null)).toBeNull();
        expect(difficultyLabel('')).toBeNull();
        expect(intensityLabel(undefined)).toBeNull();
    });
});
