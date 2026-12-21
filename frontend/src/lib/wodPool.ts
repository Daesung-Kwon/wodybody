import { seoulToday } from './wodTitleDate';
import { POOL_DAYS, getPoolWod } from './catalog';
import type { PoolWod, TrackId } from './catalogTypes';

/** 풀 시작일. dayIndex = ((날짜 - 시작일) mod 30) + 1 */
export const POOL_START = { year: 2026, month: 1, day: 1 } as const;

export const TRACK_STORAGE_KEY = 'wb-track';
export const DEFAULT_TRACK: TrackId = 'bodyweight';

function utcNoon(year: number, month: number, day: number): number {
    return Date.UTC(year, month - 1, day, 12, 0, 0);
}

export function seoulHour(now = new Date()): number {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Seoul',
        hour: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(now);
    return Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
}

/** 매일 06:00 KST 이전이면 전날 배정을 유지한다. */
export function assignmentDate(now = new Date()): Date {
    const today = seoulToday(now);
    if (seoulHour(now) < 6) {
        const prev = new Date(today);
        prev.setDate(prev.getDate() - 1);
        return prev;
    }
    return today;
}

export function dateKey(day: Date): string {
    const y = day.getFullYear();
    const m = String(day.getMonth() + 1).padStart(2, '0');
    const d = String(day.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function dayIndexForDate(day: Date, start = POOL_START): number {
    const startMs = utcNoon(start.year, start.month, start.day);
    const dayMs = utcNoon(day.getFullYear(), day.getMonth() + 1, day.getDate());
    const diffDays = Math.round((dayMs - startMs) / 86_400_000);
    const mod = ((diffDays % POOL_DAYS) + POOL_DAYS) % POOL_DAYS;
    return mod + 1;
}

export function dayIndexForNow(now = new Date()): number {
    return dayIndexForDate(assignmentDate(now));
}

export function wrapDayIndex(index: number): number {
    const mod = ((index - 1) % POOL_DAYS + POOL_DAYS) % POOL_DAYS;
    return mod + 1;
}

export function poolWodFor(dayIndex: number, track: TrackId): PoolWod | undefined {
    return getPoolWod(wrapDayIndex(dayIndex), track);
}

export function wodIdFor(wod: PoolWod): string {
    return `${wod.dayIndex}:${wod.track}`;
}

export function readStoredTrack(): TrackId {
    try {
        const raw = localStorage.getItem(TRACK_STORAGE_KEY);
        if (raw === 'starter' || raw === 'bodyweight' || raw === 'dumbbell') return raw;
    } catch {
        /* ignore */
    }
    return DEFAULT_TRACK;
}

export function persistTrack(track: TrackId): void {
    try {
        localStorage.setItem(TRACK_STORAGE_KEY, track);
    } catch {
        /* ignore */
    }
}

export function offsetStorageKey(day: Date): string {
    return `wb-pool-offset:${dateKey(day)}`;
}

export function readDayOffset(day: Date): number {
    try {
        const raw = localStorage.getItem(offsetStorageKey(day));
        const value = raw == null ? 0 : Number(raw);
        return Number.isFinite(value) ? value : 0;
    } catch {
        return 0;
    }
}

export function persistDayOffset(day: Date, offset: number): void {
    try {
        localStorage.setItem(offsetStorageKey(day), String(offset));
    } catch {
        /* ignore */
    }
}
