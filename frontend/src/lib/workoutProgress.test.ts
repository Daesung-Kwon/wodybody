import { describe, expect, it } from 'vitest';
import { currentStreak, recentRecords, weekStrip } from './workoutProgress';

const now = new Date(2026, 11, 3, 9, 0, 0);
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString();

describe('workoutProgress', () => {
    it('builds seven local days ending today', () => {
        const days = weekStrip([
            { completed_at: at(3, 1) },
            { completed_at: at(1, 8) },
            { completed_at: at(1, 21) },
        ], now);
        expect(days).toHaveLength(7);
        expect(days[6]).toMatchObject({ key: '2026-12-03', label: '목', count: 1, isToday: true });
        expect(days.find((day) => day.key === '2026-12-01')?.count).toBe(2);
        expect(days[0].key).toBe('2026-11-27');
    });

    it('keeps a streak when today is still empty', () => {
        const streak = currentStreak([
            { completed_at: at(2) },
            { completed_at: at(1) },
            { completed_at: new Date(2026, 10, 30, 10).toISOString() },
        ], now);
        expect(streak).toBe(3);
    });

    it('breaks the streak on a gap', () => {
        const streak = currentStreak([
            { completed_at: at(3) },
            { completed_at: at(1) },
        ], now);
        expect(streak).toBe(1);
    });

    it('returns the newest records first', () => {
        const recent = recentRecords([
            { completed_at: '2026-11-01T00:00:00Z', program_title: 'Old' },
            { completed_at: '2026-12-02T00:00:00Z', program_title: 'New' },
            { completed_at: 'not-a-date', program_title: 'Bad' },
        ]);
        expect(recent.map((record) => record.program_title)).toEqual(['New', 'Old']);
    });
});
