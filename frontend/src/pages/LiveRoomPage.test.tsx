import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { AuthProvider } from '../contexts/AuthContext';
import { LocaleProvider } from '../contexts/LocaleContext';
import { setAccessToken } from '../lib/tokenStore';
import { poolWodFor } from '../lib/wodPool';
import { LIVE_ROOM_COPY, containsForbiddenDecorators } from '../components/liveRoom/liveRoomCopy';
import LiveRoomPage from './LiveRoomPage';
import type { ActiveRoomSnapshot } from '../lib/liveWodApi';

vi.mock('../utils/api', () => ({
    userApi: {
        getProfile: vi.fn(),
        logout: vi.fn(),
    },
    setGlobalRedirectToLogin: vi.fn(),
}));

const CODE = 'k7m2pq9x';

function wodSnapshot() {
    return {
        starter: poolWodFor(1, 'starter'),
        bodyweight: poolWodFor(1, 'bodyweight'),
        dumbbell: poolWodFor(1, 'dumbbell'),
        dayIndex: 1,
    };
}

function snapshot(partial: Partial<ActiveRoomSnapshot> = {}): ActiveRoomSnapshot {
    return {
        room: { title: '아침 6시 홈트방', schedule_note: '월수금 06:00' },
        session: null,
        counts: { joined: 0, completed: 0 },
        participants: [],
        version: '0:none:0:0:0',
        server_now_ms: Date.now(),
        ...partial,
    };
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function renderRoom() {
    return render(
        <ThemeProvider>
            <LocaleProvider>
                <AuthProvider onRedirectToLogin={() => undefined}>
                    <MemoryRouter initialEntries={[`/r/${CODE}`]}>
                        <Routes>
                            <Route path="/r/:code" element={<LiveRoomPage pollWaitingMs={3000} pollIdleMs={5000} />} />
                        </Routes>
                    </MemoryRouter>
                </AuthProvider>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('LiveRoomPage member room', () => {
    const fetchMock = vi.fn();

    beforeEach(async () => {
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        await setAccessToken(null);
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('shows a loading placeholder before the first snapshot arrives', async () => {
        let resolveFetch: ((value: Response) => void) | undefined;
        fetchMock.mockImplementation(
            () =>
                new Promise<Response>((resolve) => {
                    resolveFetch = resolve;
                }),
        );
        renderRoom();
        expect(await screen.findByLabelText(LIVE_ROOM_COPY.loading)).toBeInTheDocument();
        expect(document.querySelector('[data-loading-retry-slot]')).not.toBeNull();
        expect(screen.queryByRole('button', { name: LIVE_ROOM_COPY.retry })).toBeNull();
        await waitFor(() => {
            expect(resolveFetch).toBeTypeOf('function');
        });
        resolveFetch?.(jsonResponse(snapshot()));
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
    });

    it('shows the waiting empty state when session is null', async () => {
        fetchMock.mockResolvedValue(jsonResponse(snapshot()));
        renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByText(LIVE_ROOM_COPY.waitingNoSession)).toBeInTheDocument();
        expect(screen.getByText(LIVE_ROOM_COPY.emptyMembers)).toBeInTheDocument();
    });

    it('shows 404, network, room_full, and session_ended errors with retry', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ error: 'room_not_found', message: '방을 찾을 수 없습니다', server_now_ms: Date.now() }, 404),
        );
        const first = renderRoom();
        expect(await screen.findByText(LIVE_ROOM_COPY.notFound)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: LIVE_ROOM_COPY.goHome })).toBeInTheDocument();
        first.unmount();

        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        const second = renderRoom();
        expect(await screen.findByText(LIVE_ROOM_COPY.network)).toBeInTheDocument();
        expect(screen.queryByText(/버튼을 눌러 다시 불러오세요/)).toBeNull();
        second.unmount();

        fetchMock.mockResolvedValue(
            jsonResponse(
                snapshot({
                    session: {
                        id: 12,
                        session_date: '2026-12-22',
                        status: 'waiting',
                        countdown_sec: 10,
                        started_at_ms: null,
                        ended_at_ms: null,
                        wod: wodSnapshot(),
                    },
                    version: '12:waiting:0:0:0',
                }),
            ),
        );
        renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fetchMock.mockImplementation(async (input: RequestInfo) => {
            const url = String(input);
            if (url.includes('/join')) {
                return jsonResponse({ error: 'room_full', message: '방 인원이 가득 찼습니다', server_now_ms: Date.now() }, 409);
            }
            return jsonResponse(
                snapshot({
                    session: {
                        id: 12,
                        session_date: '2026-12-22',
                        status: 'waiting',
                        countdown_sec: 10,
                        started_at_ms: null,
                        ended_at_ms: null,
                        wod: wodSnapshot(),
                    },
                    version: '12:waiting:0:0:0',
                }),
            );
        });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByText(LIVE_ROOM_COPY.roomFull)).toBeInTheDocument();
    });

    it('shows session_ended when join is rejected after the host ends the round', async () => {
        fetchMock.mockImplementation(async (input: RequestInfo) => {
            if (String(input).includes('/join')) {
                return jsonResponse(
                    { error: 'session_ended', message: '종료된 회차에는 입장할 수 없습니다', server_now_ms: Date.now() },
                    409,
                );
            }
            return jsonResponse(
                snapshot({
                    session: {
                        id: 12,
                        session_date: '2026-12-22',
                        status: 'waiting',
                        countdown_sec: 10,
                        started_at_ms: null,
                        ended_at_ms: null,
                        wod: wodSnapshot(),
                    },
                    version: '12:waiting:0:0:0',
                }),
            );
        });
        renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByText(LIVE_ROOM_COPY.sessionEnded)).toBeInTheDocument();
    });

    it('lets a member switch tracks, join, and see the selected WOD movements', async () => {
        const waiting = snapshot({
            session: {
                id: 12,
                session_date: '2026-12-22',
                status: 'waiting',
                countdown_sec: 10,
                started_at_ms: null,
                ended_at_ms: null,
                wod: wodSnapshot(),
            },
            counts: { joined: 18, completed: 15 },
            participants: [{ nickname: '아주아주아주아주긴닉네임입니다', track: 'starter', completed: false }],
            version: '12:waiting:18:15:1',
        });
        fetchMock.mockImplementation(async (input: RequestInfo, init?: RequestInit) => {
            const url = String(input);
            if (url.includes('/join')) {
                const body = JSON.parse(String(init?.body ?? '{}')) as { track: string; nickname: string };
                return jsonResponse({
                    participant_id: 41,
                    nickname: body.nickname,
                    track: body.track,
                    joined_at_ms: Date.now(),
                    completed_at_ms: null,
                    server_now_ms: Date.now(),
                });
            }
            return jsonResponse(waiting);
        });
        renderRoom();
        expect(await screen.findByText('18')).toBeInTheDocument();
        expect(screen.getByText('15')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('tab', { name: '입문' }));
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘하늘하늘하늘하늘하늘하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByText(LIVE_ROOM_COPY.waitingJoined)).toBeInTheDocument();
        expect(screen.getByText(/첫날 스쿼트와 당기기/)).toBeInTheDocument();
        const joinCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/join'));
        expect(joinCall).toBeTruthy();
        expect(JSON.parse(String((joinCall?.[1] as RequestInit).body)).track).toBe('starter');
        expect(screen.getByTitle('아주아주아주아주긴닉네임입니다')).toBeInTheDocument();
        expect(screen.getByText('아주아주아주아주긴닉네임입니다')).toBeInTheDocument();
    });

    it('renders a synced countdown from started_at_ms and clock offset', async () => {
        const now = 1_800_000_000_000;
        vi.spyOn(Date, 'now').mockReturnValue(now);
        const startedAt = now + 8_000;
        fetchMock.mockImplementation(async (input: RequestInfo) => {
            const url = String(input);
            if (url.includes('/join')) {
                return jsonResponse({
                    participant_id: 41,
                    nickname: '하늘',
                    track: 'bodyweight',
                    joined_at_ms: now,
                    completed_at_ms: null,
                    server_now_ms: now,
                });
            }
            return jsonResponse(
                snapshot({
                    session: {
                        id: 12,
                        session_date: '2026-12-22',
                        status: 'countdown',
                        countdown_sec: 10,
                        started_at_ms: startedAt,
                        ended_at_ms: null,
                        wod: wodSnapshot(),
                    },
                    version: '12:countdown:1:0:1',
                    server_now_ms: now,
                    counts: { joined: 1, completed: 0 },
                    participants: [{ nickname: '하늘', track: 'bodyweight', completed: false }],
                }),
            );
        });
        renderRoom();
        expect(await screen.findByRole('button', { name: LIVE_ROOM_COPY.enter })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByText(LIVE_ROOM_COPY.countdownLabel)).toBeInTheDocument();
        expect(screen.getByText('00:08')).toBeInTheDocument();
        const timer = document.querySelector('[data-live-timer]');
        expect(timer).not.toBeNull();
        expect(getComputedStyle(timer as Element).fontVariantNumeric).toContain('tabular-nums');
    });

    it('records completion in one tap and shows the completed badge', async () => {
        const now = Date.now();
        fetchMock.mockImplementation(async (input: RequestInfo) => {
            const url = String(input);
            if (url.includes('/join')) {
                return jsonResponse({
                    participant_id: 41,
                    nickname: '하늘',
                    track: 'bodyweight',
                    joined_at_ms: now - 20_000,
                    completed_at_ms: null,
                    server_now_ms: now,
                });
            }
            if (url.includes('/complete')) {
                return jsonResponse({
                    completed_at_ms: now,
                    result_seconds: 75,
                    already_completed: false,
                    server_now_ms: now,
                });
            }
            return jsonResponse(
                snapshot({
                    session: {
                        id: 12,
                        session_date: '2026-12-22',
                        status: 'running',
                        countdown_sec: 0,
                        started_at_ms: now - 20_000,
                        ended_at_ms: null,
                        wod: wodSnapshot(),
                    },
                    version: '12:running:1:0:1',
                    server_now_ms: now,
                    counts: { joined: 1, completed: 0 },
                    participants: [{ nickname: '하늘', track: 'bodyweight', completed: false }],
                }),
            );
        });
        renderRoom();
        expect(await screen.findByRole('button', { name: LIVE_ROOM_COPY.enter })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByRole('button', { name: LIVE_ROOM_COPY.complete })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.complete }));
        expect((await screen.findAllByText(LIVE_ROOM_COPY.completedBadge)).length).toBeGreaterThan(0);
        expect(screen.getByText('01:15')).toBeInTheDocument();
        expect(screen.queryByText(LIVE_ROOM_COPY.elapsedLabel)).toBeNull();
        const completeCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/complete'));
        expect(completeCall).toBeTruthy();
    });

    it('pauses polling while hidden and resyncs immediately when visible again', async () => {
        fetchMock.mockResolvedValue(jsonResponse(snapshot({ version: '0:none:0:0:0' })));
        renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        const initialCalls = fetchMock.mock.calls.length;

        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(fetchMock.mock.calls.length).toBe(initialCalls);

        fetchMock.mockResolvedValue(
            jsonResponse({ unchanged: true, version: '0:none:0:0:0', server_now_ms: Date.now() + 10 }),
        );
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
        document.dispatchEvent(new Event('visibilitychange'));
        await waitFor(() => {
            expect(fetchMock.mock.calls.length).toBeGreaterThan(initialCalls);
        });
        const lastUrl = String(fetchMock.mock.calls.at(-1)?.[0]);
        expect(lastUrl).toContain('since=');
        expect(screen.getByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
    });

    it('opens the existing movement sheet when a catalog movement is tapped', async () => {
        const waiting = snapshot({
            session: {
                id: 12,
                session_date: '2026-12-22',
                status: 'waiting',
                countdown_sec: 10,
                started_at_ms: null,
                ended_at_ms: null,
                wod: wodSnapshot(),
            },
            version: '12:waiting:0:0:0',
        });
        fetchMock.mockImplementation(async (input: RequestInfo) => {
            if (String(input).includes('/join')) {
                return jsonResponse({
                    participant_id: 41,
                    nickname: '하늘',
                    track: 'bodyweight',
                    joined_at_ms: Date.now(),
                    completed_at_ms: null,
                    server_now_ms: Date.now(),
                });
            }
            return jsonResponse(waiting);
        });
        renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        const row = await screen.findByRole('button', { name: '팔 벌려 뛰기' });
        fireEvent.click(row);
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('joins immediately in waiting state and shows the joined nickname and count', async () => {
        const waiting = snapshot({
            session: {
                id: 12,
                session_date: '2026-12-22',
                status: 'waiting',
                countdown_sec: 10,
                started_at_ms: null,
                ended_at_ms: null,
                wod: wodSnapshot(),
            },
            version: '12:waiting:0:0:0',
        });
        const afterJoin = snapshot({
            session: waiting.session,
            counts: { joined: 1, completed: 0 },
            participants: [{ nickname: '하늘', track: 'bodyweight', completed: false }],
            version: '12:waiting:1:0:1',
        });
        let joined = false;
        fetchMock.mockImplementation(async (input: RequestInfo) => {
            if (String(input).includes('/join')) {
                joined = true;
                return jsonResponse({
                    participant_id: 41,
                    nickname: '하늘',
                    track: 'bodyweight',
                    joined_at_ms: Date.now(),
                    completed_at_ms: null,
                    server_now_ms: Date.now(),
                });
            }
            return jsonResponse(joined ? afterJoin : waiting);
        });
        renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(LIVE_ROOM_COPY.nickname), { target: { value: '하늘' } });
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.enter }));
        expect(await screen.findByText(LIVE_ROOM_COPY.waitingJoined)).toBeInTheDocument();
        expect(screen.getByText('나')).toBeInTheDocument();
        expect(screen.getByTitle('하늘')).toBeInTheDocument();
        expect(screen.getByText('1')).toBeInTheDocument();
        expect(fetchMock.mock.calls.some((call) => String(call[0]).includes('/join'))).toBe(true);
    });

    it('keeps the join CTA as 입장하기 when the session is already running', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                snapshot({
                    session: {
                        id: 12,
                        session_date: '2026-12-22',
                        status: 'running',
                        countdown_sec: 0,
                        started_at_ms: Date.now() - 5_000,
                        ended_at_ms: null,
                        wod: wodSnapshot(),
                    },
                    version: '12:running:0:0:0',
                }),
            ),
        );
        renderRoom();
        expect(await screen.findByRole('button', { name: LIVE_ROOM_COPY.enter })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: LIVE_ROOM_COPY.startWorkout })).toBeNull();
    });

    it('shows a home button instead of retry when the room code is missing', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ error: 'room_not_found', message: '방을 찾을 수 없습니다', server_now_ms: Date.now() }, 404),
        );
        render(
            <ThemeProvider>
                <LocaleProvider>
                    <AuthProvider onRedirectToLogin={() => undefined}>
                        <MemoryRouter initialEntries={[`/r/${CODE}`]}>
                            <Routes>
                                <Route path="/r/:code" element={<LiveRoomPage pollWaitingMs={3000} pollIdleMs={5000} />} />
                                <Route path="/" element={<div>home-route</div>} />
                            </Routes>
                        </MemoryRouter>
                    </AuthProvider>
                </LocaleProvider>
            </ThemeProvider>,
        );
        expect(await screen.findByText(LIVE_ROOM_COPY.notFound)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: LIVE_ROOM_COPY.goHome })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: LIVE_ROOM_COPY.retry })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: LIVE_ROOM_COPY.goHome }));
        expect(await screen.findByText('home-route')).toBeInTheDocument();
    });

    it('reveals the delayed retry control after 3 seconds of loading', async () => {
        fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
        renderRoom();
        expect(await screen.findByLabelText(LIVE_ROOM_COPY.loading)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: LIVE_ROOM_COPY.retry })).toBeNull();
        expect(await screen.findByRole('button', { name: LIVE_ROOM_COPY.retry }, { timeout: 4000 })).toBeInTheDocument();
    });

    it('keeps member copy free of payment, Pro, and decorative separators', async () => {
        fetchMock.mockResolvedValue(jsonResponse(snapshot()));
        const { container } = renderRoom();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        const text = container.textContent ?? '';
        expect(text).not.toMatch(/결제|Pro|업셀|프리미엄|구독/);
        expect(containsForbiddenDecorators(text)).toBe(false);
        for (const value of Object.values(LIVE_ROOM_COPY)) {
            expect(containsForbiddenDecorators(value)).toBe(false);
        }
        expect(screen.queryByText(/Pro/)).toBeNull();
    });
});
