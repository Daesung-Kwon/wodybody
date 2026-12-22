import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from './tokenStore';
import {
    clockOffsetMs,
    completeSession,
    createRoom,
    getActiveRoom,
    getHostAttendance,
    getOrCreateDeviceParticipantKey,
    getRememberedClockOffsetMs,
    isUnchangedActiveRoom,
    joinSession,
    manageSession,
    mergeOrAdjustParticipant,
    participantKey,
    PARTICIPANT_KEY_STORAGE,
    rememberClockOffset,
    resetRememberedClockOffset,
    serverNowMs,
} from './liveWodApi';

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

describe('liveWodApi helpers', () => {
    beforeEach(() => {
        localStorage.clear();
        resetRememberedClockOffset();
    });

    it('computes clockOffsetMs as server_now_ms minus Date.now()', () => {
        expect(clockOffsetMs(1_000_500, 1_000_000)).toBe(500);
        expect(clockOffsetMs(999_000, 1_000_000)).toBe(-1000);
    });

    it('remembers clock offset and derives server now from it', () => {
        const offset = rememberClockOffset(5_000, 4_200);
        expect(offset).toBe(800);
        expect(getRememberedClockOffsetMs()).toBe(800);
        expect(serverNowMs(800, 4_200)).toBe(5_000);
    });

    it('creates and reuses a persistent dev participant_key', () => {
        const first = getOrCreateDeviceParticipantKey();
        expect(first.startsWith('dev:')).toBe(true);
        expect(localStorage.getItem(PARTICIPANT_KEY_STORAGE)).toBe(first);
        expect(getOrCreateDeviceParticipantKey()).toBe(first);
        expect(participantKey()).toBe(first);
    });

    it('prefers user:<id> when a logged-in user id is provided', () => {
        getOrCreateDeviceParticipantKey();
        expect(participantKey(42)).toBe('user:42');
    });
});

describe('liveWodApi endpoints', () => {
    const fetchMock = vi.fn();

    beforeEach(async () => {
        localStorage.clear();
        resetRememberedClockOffset();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        await setAccessToken(null);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('createRoom posts title and stores clock offset from server_now_ms', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                {
                    room_code: 'k7m2pq9x',
                    invite_url: 'https://www.wodybody.com/r/k7m2pq9x',
                    host_url: 'https://www.wodybody.com/host/rooms/k7m2pq9x#host_key=tok',
                    host_token: 'tok',
                    plan_tier: 'free',
                    max_members: 10,
                    server_now_ms: 1_797_900_000_000,
                },
                201,
            ),
        );
        const created = await createRoom({ title: '아침 6시 홈트방', schedule_note: '월수금 06:00' });
        expect(created.room_code).toBe('k7m2pq9x');
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
        expect(url).toContain('/api/rooms');
        expect(init.method).toBe('POST');
        expect(JSON.parse(String(init.body))).toMatchObject({ title: '아침 6시 홈트방' });
        expect(Math.abs(getRememberedClockOffsetMs() - clockOffsetMs(1_797_900_000_000))).toBeLessThan(50);
    });

    it('getActiveRoom requests since and treats unchanged payloads as clock-only updates', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({
                room: { title: '아침 6시 홈트방', schedule_note: '월수금 06:00' },
                session: null,
                counts: { joined: 0, completed: 0 },
                participants: [],
                version: '0:none:0:0:0',
                server_now_ms: 1000,
            }),
        );
        const full = await getActiveRoom('k7m2pq9x');
        expect(isUnchangedActiveRoom(full)).toBe(false);

        fetchMock.mockResolvedValueOnce(
            jsonResponse({
                unchanged: true,
                version: '0:none:0:0:0',
                server_now_ms: 2500,
            }),
        );
        const unchanged = await getActiveRoom('k7m2pq9x', '0:none:0:0:0');
        expect(isUnchangedActiveRoom(unchanged)).toBe(true);
        if (isUnchangedActiveRoom(unchanged)) {
            expect(unchanged.server_now_ms).toBe(2500);
        }
        const secondUrl = String(fetchMock.mock.calls[1]?.[0]);
        expect(secondUrl).toContain('/api/rooms/k7m2pq9x/active');
        expect(secondUrl).toContain('since=0%3Anone%3A0%3A0%3A0');
        expect(Math.abs(getRememberedClockOffsetMs() - clockOffsetMs(2500))).toBeLessThan(50);
    });

    it('manageSession sends host bearer token', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                session: { id: 12, status: 'countdown', started_at_ms: 10, countdown_sec: 10 },
                server_now_ms: 1,
            }),
        );
        await manageSession('k7m2pq9x', { action: 'start', countdown_sec: 10 }, { hostToken: 'host-secret' });
        const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
        expect((init.headers as Record<string, string>).Authorization).toBe('Bearer host-secret');
        expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/api/rooms/k7m2pq9x/sessions');
    });

    it('joinSession posts participant_key, nickname, and track', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                participant_id: 41,
                nickname: '하늘',
                track: 'starter',
                joined_at_ms: 2,
                completed_at_ms: null,
                server_now_ms: 2,
            }),
        );
        const joined = await joinSession('k7m2pq9x', 12, {
            participant_key: 'dev:3f2a0000-0000-4000-8000-000000000000',
            nickname: '하늘',
            track: 'starter',
        });
        expect(joined.participant_id).toBe(41);
        expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/sessions/12/join');
    });

    it('completeSession posts participant_key and returns idempotent payload', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                completed_at_ms: 9,
                result_seconds: 690,
                already_completed: true,
                server_now_ms: 9,
            }),
        );
        const done = await completeSession('k7m2pq9x', 12, {
            participant_key: 'dev:3f2a0000-0000-4000-8000-000000000000',
        });
        expect(done.already_completed).toBe(true);
        expect(done.result_seconds).toBe(690);
        expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/sessions/12/complete');
    });

    it('getHostAttendance sends host auth and optional date query', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                today: { session_date: '2026-12-22', joined: 1, completed: 1, rows: [] },
                week: { dates: [], completion_rate: 0, rows: [] },
                absent_recent: [],
                summary_text: 'ok',
                csv: { header: [], rows: [] },
                limits: {
                    plan_tier: 'free',
                    max_members: 10,
                    member_count: 1,
                    over_free_limit: false,
                    history_days: 7,
                    history_limited: true,
                },
                server_now_ms: 3,
            }),
        );
        await getHostAttendance('k7m2pq9x', { hostToken: 'host-secret' }, { date: '2026-12-22', days: 7 });
        const url = String(fetchMock.mock.calls[0]?.[0]);
        expect(url).toContain('/api/host/rooms/k7m2pq9x/attendance');
        expect(url).toContain('date=2026-12-22');
        expect(url).toContain('days=7');
        const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
        expect((init.headers as Record<string, string>).Authorization).toBe('Bearer host-secret');
    });

    it('mergeOrAdjustParticipant PATCHes merge and attendance payloads', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                today: { session_date: '2026-12-22', joined: 1, completed: 0, rows: [] },
                server_now_ms: 4,
            }),
        );
        await mergeOrAdjustParticipant(
            'k7m2pq9x',
            { source_participant_id: 77, target_participant_id: 41 },
            { hostToken: 'host-secret' },
        );
        const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
        expect(init.method).toBe('PATCH');
        expect(JSON.parse(String(init.body))).toEqual({
            source_participant_id: 77,
            target_participant_id: 41,
        });

        fetchMock.mockResolvedValue(
            jsonResponse({
                today: { session_date: '2026-12-22', joined: 1, completed: 1, rows: [] },
                server_now_ms: 5,
            }),
        );
        await mergeOrAdjustParticipant(
            'k7m2pq9x',
            { attendance: { session_id: 12, participant_id: 41, state: 'completed' } },
            { hostToken: 'host-secret' },
        );
        expect(JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))).toEqual({
            attendance: { session_id: 12, participant_id: 41, state: 'completed' },
        });
    });

    it('throws LiveWodApiError with backend code on 404 and 409', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ error: 'room_not_found', message: '방을 찾을 수 없습니다', server_now_ms: 1 }, 404),
        );
        await expect(getActiveRoom('missing1')).rejects.toMatchObject({
            status: 404,
            code: 'room_not_found',
        });

        fetchMock.mockResolvedValueOnce(
            jsonResponse({ error: 'room_full', message: '방 인원이 가득 찼습니다', server_now_ms: 1 }, 409),
        );
        await expect(
            joinSession('k7m2pq9x', 12, {
                participant_key: 'dev:3f2a0000-0000-4000-8000-000000000000',
                nickname: '하늘',
                track: 'starter',
            }),
        ).rejects.toMatchObject({ status: 409, code: 'room_full' });
    });
});
