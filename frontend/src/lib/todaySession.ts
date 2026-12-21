import type { Lang } from './locale';
import type { ActiveMove, TrackId } from './catalogTypes';

export const TIMER_SESSION_KEY = 'wb-timer-session';
export const TIMER_RUNNING_KEY = 'wb-timer-running';

export interface TimerSession {
    dateKey: string;
    track: TrackId;
    lang: Lang;
    title: { ko: string; en: string };
    durationMinutes: number;
    moves: ActiveMove[];
}

export function writeTimerSession(session: TimerSession): void {
    try {
        localStorage.setItem(TIMER_SESSION_KEY, JSON.stringify(session));
    } catch {
        /* ignore */
    }
}

export function readTimerSession(): TimerSession | null {
    try {
        const raw = localStorage.getItem(TIMER_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as TimerSession;
        if (!parsed || !Array.isArray(parsed.moves)) return null;
        return parsed;
    } catch {
        return null;
    }
}

export function setTimerRunning(running: boolean): void {
    try {
        if (running) localStorage.setItem(TIMER_RUNNING_KEY, '1');
        else localStorage.removeItem(TIMER_RUNNING_KEY);
    } catch {
        /* ignore */
    }
}

export function isTimerRunning(): boolean {
    try {
        return localStorage.getItem(TIMER_RUNNING_KEY) === '1';
    } catch {
        return false;
    }
}
