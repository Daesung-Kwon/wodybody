import type { LiveSessionState, LiveStatus, LiveWorkoutType } from '../../types/live';

const KEY = 'wodybody.live.recent';

export interface StoredLiveSession {
    id: number;
    title: string;
    workout_type: LiveWorkoutType;
    duration_sec: number;
    status: LiveStatus;
    reps_per_round: number | null;
}

function isStatus(value: unknown): value is LiveStatus {
    return value === 'lobby' || value === 'live' || value === 'ended';
}

function isWorkout(value: unknown): value is LiveWorkoutType {
    return value === 'amrap' || value === 'for_time';
}

function isStored(value: unknown): value is StoredLiveSession {
    if (!value || typeof value !== 'object') return false;
    const row = value as Record<string, unknown>;
    return typeof row.id === 'number'
        && typeof row.title === 'string'
        && isWorkout(row.workout_type)
        && typeof row.duration_sec === 'number'
        && isStatus(row.status)
        && (row.reps_per_round === null || typeof row.reps_per_round === 'number');
}

export function readRecent(): StoredLiveSession[] {
    if (typeof localStorage === 'undefined') return [];
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(isStored).slice(0, 20);
    } catch {
        return [];
    }
}

export function rememberSession(session: LiveSessionState): void {
    if (typeof localStorage === 'undefined') return;
    const row: StoredLiveSession = {
        id: session.id,
        title: session.title,
        workout_type: session.workout_type,
        duration_sec: session.duration_sec,
        status: session.status,
        reps_per_round: session.reps_per_round,
    };
    const next = [row, ...readRecent().filter((item) => item.id !== row.id)].slice(0, 20);
    localStorage.setItem(KEY, JSON.stringify(next));
}

export function forgetSession(id: number): void {
    if (typeof localStorage === 'undefined') return;
    const next = readRecent().filter((item) => item.id !== id);
    localStorage.setItem(KEY, JSON.stringify(next));
}
