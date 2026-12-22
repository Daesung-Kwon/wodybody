import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { LocaleProvider } from '../../contexts/LocaleContext';
import { AuthProvider } from '../../contexts/AuthContext';
import { setAccessToken } from '../../lib/tokenStore';
import type { ActiveRoomSnapshot, HostAttendanceResponse } from '../../lib/liveWodApi';
import HostAttendancePage from './HostAttendancePage';
import { persistHostKey } from './hostAuth';
import { HOST_COPY, containsForbiddenDecorators } from './hostCopy';

vi.mock('../../utils/api', () => ({
    userApi: {
        getProfile: vi.fn(),
        logout: vi.fn(),
    },
    setGlobalRedirectToLogin: vi.fn(),
}));

const CODE = 'k7m2pq9x';
const TOKEN = 'host-secret';

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function activeSnapshot(): ActiveRoomSnapshot {
    return {
        room: { title: '아침 6시 홈트방', schedule_note: '매일 오전 6:00' },
        session: {
            id: 12,
            session_date: '2026-12-22',
            status: 'waiting',
            countdown_sec: 10,
            started_at_ms: null,
            ended_at_ms: null,
            wod: {},
        },
        counts: { joined: 18, completed: 15 },
        participants: [],
        version: '12:waiting:18:15:5',
        server_now_ms: Date.now(),
    };
}

function attendance(partial: Partial<HostAttendanceResponse> = {}): HostAttendanceResponse {
    return {
        today: {
            session_date: '2026-12-22',
            joined: 18,
            completed: 15,
            rows: [
                {
                    participant_id: 41,
                    nickname: '하늘',
                    track: 'bodyweight',
                    state: 'completed',
                    result_seconds: 690,
                    adjusted_by_host: false,
                },
                {
                    participant_id: 42,
                    nickname: '아주아주아주아주긴닉네임입니다',
                    track: 'starter',
                    state: 'joined',
                    result_seconds: null,
                    adjusted_by_host: false,
                },
            ],
        },
        week: {
            dates: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
            completion_rate: 0.72,
            rows: [
                {
                    participant_id: 41,
                    nickname: '하늘',
                    marks: ['completed', 'none', 'joined', 'none', 'completed', 'none', 'completed'],
                },
                {
                    participant_id: 42,
                    nickname: '아주아주아주아주긴닉네임입니다',
                    marks: ['none', 'joined', 'joined', 'none', 'none', 'joined', 'joined'],
                },
            ],
        },
        absent_recent: [{ participant_id: 55, nickname: '바다', last_joined_date: '2026-12-18' }],
        summary_text:
            '아침 6시 홈트방\n12월 22일 화요일\n\n참여 18명\n완주 15명\n이번 주 완주율 72%\n\n내일도 같은 링크에서 시작합니다\nhttps://www.wodybody.com/r/k7m2pq9x',
        csv: {
            header: ['닉네임', '12/16', '12/17', '12/18', '12/19', '12/20', '12/21', '12/22'],
            rows: [
                ['하늘', '완주', '', '참여', '', '완주', '', '완주'],
                ['아주아주아주아주긴닉네임입니다', '', '참여', '참여', '', '', '참여', '참여'],
            ],
        },
        limits: {
            plan_tier: 'free',
            max_members: 10,
            member_count: 18,
            over_free_limit: true,
            history_days: 7,
            history_limited: true,
        },
        server_now_ms: Date.now(),
        ...partial,
    };
}

function emptyAttendance(): HostAttendanceResponse {
    return attendance({
        today: { session_date: '2026-12-22', joined: 0, completed: 0, rows: [] },
        week: {
            dates: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
            completion_rate: 0,
            rows: [],
        },
        absent_recent: [],
        summary_text: '아침 6시 홈트방\n12월 22일 화요일\n\n참여 0명\n완주 0명\n이번 주 완주율 0%',
        csv: { header: ['닉네임'], rows: [] },
        limits: {
            plan_tier: 'free',
            max_members: 10,
            member_count: 0,
            over_free_limit: false,
            history_days: 7,
            history_limited: true,
        },
    });
}

function renderHost(path = `/host/rooms/${CODE}`) {
    return render(
        <ThemeProvider>
            <LocaleProvider>
                <AuthProvider onRedirectToLogin={() => undefined}>
                    <MemoryRouter initialEntries={[path]}>
                        <Routes>
                            <Route path="/host/rooms/:code" element={<HostAttendancePage pollMs={60_000} />} />
                        </Routes>
                    </MemoryRouter>
                </AuthProvider>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('HostAttendancePage', () => {
    const fetchMock = vi.fn();
    const writeText = vi.fn();

    beforeEach(async () => {
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        await setAccessToken(null);
        fetchMock.mockReset();
        writeText.mockReset();
        writeText.mockResolvedValue(undefined);
        vi.stubGlobal('fetch', fetchMock);
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText },
        });
        Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
        window.history.replaceState(null, '', `/host/rooms/${CODE}`);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    function mockHappy(payload: HostAttendanceResponse = attendance()) {
        fetchMock.mockImplementation(async (input: RequestInfo, init?: RequestInit) => {
            const url = String(input);
            if (url.includes('/attendance')) {
                const headers = (init?.headers ?? {}) as Record<string, string>;
                if (headers.Authorization !== `Bearer ${TOKEN}`) {
                    return jsonResponse({ error: 'unauthorized', message: '방장 권한이 필요합니다' }, 401);
                }
                return jsonResponse(payload);
            }
            if (url.includes('/active')) return jsonResponse(activeSnapshot());
            if (url.includes('/sessions')) {
                return jsonResponse({
                    session: { id: 12, status: 'countdown', started_at_ms: Date.now() + 10_000, countdown_sec: 10 },
                    server_now_ms: Date.now(),
                });
            }
            if (url.includes('/merge')) {
                return jsonResponse({ today: payload.today, server_now_ms: Date.now() });
            }
            return jsonResponse({ error: 'not_found', message: '없음' }, 404);
        });
    }

    it('shows a loading placeholder before attendance arrives', async () => {
        persistHostKey(CODE, TOKEN);
        let resolveAttendance: ((value: Response) => void) | undefined;
        fetchMock.mockImplementation((input: RequestInfo) => {
            if (String(input).includes('/attendance')) {
                return new Promise<Response>((resolve) => {
                    resolveAttendance = resolve;
                });
            }
            return Promise.resolve(jsonResponse(activeSnapshot()));
        });
        renderHost();
        expect(await screen.findByLabelText(HOST_COPY.loading)).toBeInTheDocument();
        await waitFor(() => {
            expect(resolveAttendance).toBeTypeOf('function');
        });
        resolveAttendance?.(jsonResponse(attendance()));
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
    });

    it('extracts host_key from the hash, stores it, and sends Bearer auth', async () => {
        mockHappy();
        window.history.replaceState(null, '', `/host/rooms/${CODE}#host_key=${TOKEN}`);
        renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(localStorage.getItem(`wb_host_key:${CODE}`)).toBe(TOKEN);
        const attendanceCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/attendance'));
        expect((attendanceCall?.[1] as RequestInit).headers).toMatchObject({ Authorization: `Bearer ${TOKEN}` });
        expect(window.location.hash).toBe('');
    });

    it('rejects query-string host_key and does not send that token', async () => {
        mockHappy();
        window.history.replaceState(null, '', `/host/rooms/${CODE}?host_key=leaked-token`);
        renderHost();
        expect(await screen.findByText(HOST_COPY.queryRejected)).toBeInTheDocument();
        expect(localStorage.getItem(`wb_host_key:${CODE}`)).toBeNull();
        const leaked = fetchMock.mock.calls.some((call) => {
            const headers = ((call[1] as RequestInit | undefined)?.headers ?? {}) as Record<string, string>;
            return headers.Authorization === 'Bearer leaked-token';
        });
        expect(leaked).toBe(false);
    });

    it('shows unauthorized when there is no host key', async () => {
        renderHost();
        expect(await screen.findByText(HOST_COPY.unauthorizedTitle)).toBeInTheDocument();
        expect(screen.getByLabelText(HOST_COPY.pasteHostLink)).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('shows 401 and network errors with retry', async () => {
        persistHostKey(CODE, TOKEN);
        fetchMock.mockResolvedValue(jsonResponse({ error: 'unauthorized', message: '방장 권한이 필요합니다' }, 401));
        const first = renderHost();
        expect(await screen.findByText(HOST_COPY.unauthorizedTitle)).toBeInTheDocument();
        first.unmount();

        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
        renderHost();
        expect(await screen.findByText(HOST_COPY.network)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.retry })).toBeInTheDocument();
    });

    it('renders KPI numbers, member rows, and switches to the week tab', async () => {
        persistHostKey(CODE, TOKEN);
        mockHappy();
        const { container } = renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(screen.getByText('18')).toBeInTheDocument();
        expect(screen.getByText('15')).toBeInTheDocument();
        expect(screen.getByText('72%')).toBeInTheDocument();
        expect(screen.getByText('하늘')).toBeInTheDocument();
        expect(screen.getByText('아주아주아주아주긴닉네임입니다')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: HOST_COPY.tabWeek })).toHaveTextContent('주간 현황');
        fireEvent.click(screen.getByRole('tab', { name: HOST_COPY.tabWeek }));
        expect(screen.getByText(HOST_COPY.absentList)).toBeInTheDocument();
        expect(screen.getByText('바다')).toBeInTheDocument();
        expect(containsForbiddenDecorators(container.textContent ?? '')).toBe(false);
        expect(container.textContent).not.toContain('·');
        expect(container.textContent).not.toContain('→');
        const kpi = screen.getByText('72%');
        expect(getComputedStyle(kpi).fontVariantNumeric).toContain('tabular-nums');
    });

    it('opens the Kakao summary sheet and copies server summary_text', async () => {
        persistHostKey(CODE, TOKEN);
        mockHappy();
        renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.copySummary })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.copySummary }));
        expect(await screen.findByRole('dialog', { name: HOST_COPY.summaryTitle })).toBeInTheDocument();
        expect(screen.getByText(/이번 주 완주율 72%/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.copyKakao }));
        await waitFor(() => {
            expect(writeText).toHaveBeenCalledWith(expect.stringContaining('참여 18명'));
        });
        expect(await screen.findByRole('button', { name: HOST_COPY.copied })).toBeInTheDocument();
    });

    it('copies tab-delimited CSV and shows the free-limit banner only over the limit', async () => {
        persistHostKey(CODE, TOKEN);
        mockHappy();
        renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.copyCsv })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.copyCsv }));
        await waitFor(() => {
            expect(writeText).toHaveBeenCalledWith(expect.stringContaining('하늘\t완주'));
        });
        expect(screen.getByText(HOST_COPY.fakeDoor)).toBeInTheDocument();
        fireEvent.click(screen.getByText(HOST_COPY.fakeDoor));
        expect(await screen.findByRole('dialog', { name: HOST_COPY.fakeDoorTitle })).toBeInTheDocument();
        expect(screen.queryByText(/결제하기|카드 번호/)).toBeNull();
    });

    it('hides CSV and the fake-door banner when there are 0 members', async () => {
        persistHostKey(CODE, TOKEN);
        mockHappy(emptyAttendance());
        renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(screen.getByText(HOST_COPY.emptyTitle)).toBeInTheDocument();
        expect(screen.getByText('0%')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.copyInvite })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: HOST_COPY.copyCsv })).toBeNull();
        expect(screen.queryByText(HOST_COPY.fakeDoor)).toBeNull();
    });

    it('opens the duplicate nickname merge modal and PATCHes merge', async () => {
        persistHostKey(CODE, TOKEN);
        mockHappy(
            attendance({
                week: {
                    dates: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
                    completion_rate: 0.5,
                    rows: [
                        { participant_id: 41, nickname: '하늘', marks: ['completed', 'none', 'none', 'none', 'none', 'none', 'completed'] },
                        { participant_id: 77, nickname: '하늘', marks: ['none', 'none', 'joined', 'none', 'none', 'none', 'none'] },
                    ],
                },
                today: {
                    session_date: '2026-12-22',
                    joined: 1,
                    completed: 1,
                    rows: [
                        {
                            participant_id: 41,
                            nickname: '하늘',
                            track: 'bodyweight',
                            state: 'completed',
                            result_seconds: 100,
                            adjusted_by_host: false,
                        },
                    ],
                },
                limits: {
                    plan_tier: 'free',
                    max_members: 10,
                    member_count: 2,
                    over_free_limit: false,
                    history_days: 7,
                    history_limited: true,
                },
            }),
        );
        renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.mergeTitle })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.mergeTitle }));
        expect(await screen.findByRole('dialog', { name: HOST_COPY.mergeTitle })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(HOST_COPY.mergeSource), { target: { value: '77' } });
        fireEvent.change(screen.getByLabelText(HOST_COPY.mergeTarget), { target: { value: '41' } });
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.mergeCta }));
        await waitFor(() => {
            const mergeCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/merge'));
            expect(mergeCall).toBeTruthy();
            expect(JSON.parse(String((mergeCall?.[1] as RequestInit).body))).toEqual({
                source_participant_id: 77,
                target_participant_id: 41,
            });
        });
    });

    it('starts a session from the compact host control', async () => {
        persistHostKey(CODE, TOKEN);
        mockHappy();
        renderHost();
        expect(await screen.findByRole('heading', { name: '아침 6시 홈트방' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.startWorkout })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.startWorkout }));
        await waitFor(() => {
            const startCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/sessions'));
            expect(startCall).toBeTruthy();
            expect(JSON.parse(String((startCall?.[1] as RequestInit).body)).action).toBe('start');
        });
    });
});
