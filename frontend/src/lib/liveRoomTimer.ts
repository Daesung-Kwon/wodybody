import type { LiveSessionSnapshot, SessionStatus } from './liveWodApi';
import { serverNowMs } from './liveWodApi';

export type DerivedRoomStatus = SessionStatus | 'none';

export function deriveSessionStatus(
    session: LiveSessionSnapshot | null,
    nowMs: number = serverNowMs(),
): DerivedRoomStatus {
    if (!session) return 'none';
    if (session.status === 'ended' || session.ended_at_ms != null) return 'ended';
    if (session.started_at_ms == null) return 'waiting';
    const countdownMs = Math.max(0, session.countdown_sec) * 1000;
    const countdownStart = session.started_at_ms - countdownMs;
    if (nowMs < countdownStart) return 'waiting';
    if (nowMs < session.started_at_ms) return 'countdown';
    return 'running';
}

export function countdownRemainingSec(
    session: LiveSessionSnapshot,
    nowMs: number = serverNowMs(),
): number {
    if (session.started_at_ms == null) return Math.max(0, session.countdown_sec);
    return Math.max(0, Math.ceil((session.started_at_ms - nowMs) / 1000));
}

export function elapsedSec(session: LiveSessionSnapshot, nowMs: number = serverNowMs()): number {
    if (session.started_at_ms == null) return 0;
    return Math.max(0, Math.floor((nowMs - session.started_at_ms) / 1000));
}

export function pollIntervalMs(status: DerivedRoomStatus, waitingMs = 3000, idleMs = 5000): number {
    if (status === 'waiting' || status === 'countdown' || status === 'running' || status === 'none') {
        return waitingMs;
    }
    return idleMs;
}
