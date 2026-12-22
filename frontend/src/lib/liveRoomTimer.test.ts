import { describe, expect, it } from 'vitest';
import type { LiveSessionSnapshot } from './liveWodApi';
import {
    countdownRemainingSec,
    deriveSessionStatus,
    elapsedSec,
    pollIntervalMs,
} from './liveRoomTimer';

function session(partial: Partial<LiveSessionSnapshot> = {}): LiveSessionSnapshot {
    return {
        id: 12,
        session_date: '2026-12-22',
        status: 'waiting',
        countdown_sec: 10,
        started_at_ms: null,
        ended_at_ms: null,
        wod: {},
        ...partial,
    };
}

describe('liveRoomTimer', () => {
    it('derives none, waiting, countdown, running, and ended from started_at_ms', () => {
        expect(deriveSessionStatus(null, 1_000)).toBe('none');
        expect(deriveSessionStatus(session(), 1_000)).toBe('waiting');
        const started = 20_000;
        const live = session({ started_at_ms: started, countdown_sec: 10, status: 'countdown' });
        expect(deriveSessionStatus(live, 9_000)).toBe('waiting');
        expect(deriveSessionStatus(live, 10_000)).toBe('countdown');
        expect(deriveSessionStatus(live, 19_999)).toBe('countdown');
        expect(deriveSessionStatus(live, 20_000)).toBe('running');
        expect(deriveSessionStatus(session({ status: 'ended', ended_at_ms: 30_000, started_at_ms: started }), 31_000)).toBe(
            'ended',
        );
    });

    it('computes countdown remaining and elapsed seconds from the same started_at_ms', () => {
        const live = session({ started_at_ms: 20_000, countdown_sec: 10 });
        expect(countdownRemainingSec(live, 12_100)).toBe(8);
        expect(elapsedSec(live, 20_000)).toBe(0);
        expect(elapsedSec(live, 25_900)).toBe(5);
        expect(elapsedSec(live, 19_000)).toBe(0);
    });

    it('polls every 3s while waiting or live and every 5s after end', () => {
        expect(pollIntervalMs('none')).toBe(3000);
        expect(pollIntervalMs('waiting')).toBe(3000);
        expect(pollIntervalMs('countdown')).toBe(3000);
        expect(pollIntervalMs('running')).toBe(3000);
        expect(pollIntervalMs('ended')).toBe(5000);
    });
});
