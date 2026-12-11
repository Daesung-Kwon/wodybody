import { describe, expect, it } from 'vitest';
import { programIsForDay, titleCalendarParts } from './wodTitleDate';

const today = new Date(2026, 11, 10);

describe('programIsForDay', () => {
    it('rejects an older dated title under today', () => {
        expect(titleCalendarParts('10/17(금) M-Fit')).toEqual({
            year: null,
            month: 10,
            day: 17,
        });
        expect(programIsForDay({
            title: '10/17(금) M-Fit',
            created_at: '2026-10-17T09:00:00',
        }, today)).toBe(false);
    });

    it('accepts a title dated today even if it was created earlier', () => {
        expect(programIsForDay({
            title: '12/10(목) M-Fit',
            created_at: '2026-12-01T09:00:00',
        }, today)).toBe(true);
    });

    it('accepts an undated program only when it was created today', () => {
        expect(programIsForDay({ title: 'Fran', created_at: '2026-12-10T08:00:00' }, today)).toBe(true);
        expect(programIsForDay({ title: 'Fran', created_at: '2026-10-01T08:00:00' }, today)).toBe(false);
    });

    it('does not read a duration as a date', () => {
        expect(titleCalendarParts('20분 EMOM')).toBeNull();
        expect(programIsForDay({ title: '20분 EMOM', created_at: null }, today)).toBe(false);
    });
});
