import { describe, expect, it } from 'vitest';
import { formatClock, formatClockPadded, formatMinutesSeconds } from './formatDisplay';

const nonFinite = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, undefined as unknown as number];

describe('formatMinutesSeconds', () => {
    it('formats 0 and normal finite values', () => {
        expect(formatMinutesSeconds(0)).toBe('0초');
        expect(formatMinutesSeconds(45)).toBe('45초');
        expect(formatMinutesSeconds(60)).toBe('1분 00초');
        expect(formatMinutesSeconds(90)).toBe('1분 30초');
        expect(formatMinutesSeconds(125.4)).toBe('2분 05초');
    });

    it('treats non-finite values as 0', () => {
        for (const value of nonFinite) {
            expect(formatMinutesSeconds(value)).toBe('0초');
        }
    });
});

describe('formatClock', () => {
    it('formats 0 and normal finite values', () => {
        expect(formatClock(0)).toBe('0:00');
        expect(formatClock(5)).toBe('0:05');
        expect(formatClock(65)).toBe('1:05');
        expect(formatClock(125.9)).toBe('2:05');
    });

    it('treats non-finite values as 0', () => {
        for (const value of nonFinite) {
            expect(formatClock(value)).toBe('0:00');
        }
    });
});

describe('formatClockPadded', () => {
    it('formats 0 and normal finite values', () => {
        expect(formatClockPadded(0)).toBe('00:00');
        expect(formatClockPadded(5)).toBe('00:05');
        expect(formatClockPadded(65)).toBe('01:05');
        expect(formatClockPadded(125.9)).toBe('02:05');
    });

    it('treats non-finite values as 0', () => {
        for (const value of nonFinite) {
            expect(formatClockPadded(value)).toBe('00:00');
        }
    });
});
