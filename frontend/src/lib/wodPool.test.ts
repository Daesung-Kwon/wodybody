import { describe, expect, it } from 'vitest';
import { dayIndexForDate, dayIndexForNow, wrapDayIndex } from './wodPool';
import { catalogHasTowelDoorDefaults, getMovement, getPoolWod } from './catalog';

describe('KST 30-day pool rotation', () => {
    it('maps the pool start date to day 1 and wraps every 30 days', () => {
        expect(dayIndexForDate(new Date(2026, 0, 1))).toBe(1);
        expect(dayIndexForDate(new Date(2026, 0, 30))).toBe(30);
        expect(dayIndexForDate(new Date(2026, 0, 31))).toBe(1);
        expect(wrapDayIndex(31)).toBe(1);
        expect(wrapDayIndex(0)).toBe(30);
    });

    it('uses the Seoul calendar date, rolling back before 06:00 KST', () => {
        const beforeSix = new Date('2026-12-21T05:30:00+09:00');
        const afterSix = new Date('2026-12-21T06:00:00+09:00');
        expect(dayIndexForNow(beforeSix)).toBe(dayIndexForDate(new Date(2026, 11, 20)));
        expect(dayIndexForNow(afterSix)).toBe(dayIndexForDate(new Date(2026, 11, 21)));
    });

    it('returns a WOD for every day and track', () => {
        for (let day = 1; day <= 30; day += 1) {
            expect(getPoolWod(day, 'starter')).toBeTruthy();
            expect(getPoolWod(day, 'bodyweight')).toBeTruthy();
            expect(getPoolWod(day, 'dumbbell')).toBeTruthy();
        }
    });

    it('keeps towel-door-row out of defaults and swaps', () => {
        expect(catalogHasTowelDoorDefaults()).toBe(false);
        expect(getMovement('towel-door-row')).toBeUndefined();
    });
});
