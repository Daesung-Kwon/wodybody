import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import type { LiveSessionView } from '../../types/live';
import LiveSessionPage from '../LiveSessionPage';
import { liveApi } from '../../utils/api';

vi.mock('../../lib/liveSocket', () => ({
    createLiveSocket: vi.fn(() => ({
        on: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
    })),
}));

vi.mock('../../lib/tokenStore', () => ({
    getAccessToken: vi.fn(async () => 'token'),
}));

vi.mock('../../utils/api', () => ({
    liveApi: {
        time: vi.fn(async () => ({ server_time_ms: Date.now() })),
        get: vi.fn(),
        create: vi.fn(),
        join: vi.fn(),
        start: vi.fn(),
        end: vi.fn(),
        tap: vi.fn(),
        finish: vi.fn(),
    },
}));

const liveDir = dirname(fileURLToPath(import.meta.url));

function installMatchMedia(reduce: boolean): void {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: (query: string) => ({
            matches: reduce && query.includes('prefers-reduced-motion'),
            media: query,
            onchange: null,
            addListener: () => undefined,
            removeListener: () => undefined,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
            dispatchEvent: () => false,
        }),
    });
}

function view(options?: { empty?: boolean; session?: Partial<LiveSessionView['session']> }): LiveSessionView {
    const empty = options?.empty ?? false;
    const started = Date.now() - 138_000;
    const sessionPatch = options?.session;
    return {
        session: {
            id: 12,
            host_user_id: 7,
            title: '아침 AMRAP',
            workout_type: 'amrap',
            duration_sec: 600,
            reps_per_round: 10,
            started_at_ms: sessionPatch?.status === 'lobby' ? null : started,
            ended_at_ms: null,
            status: 'live',
            server_time_ms: Date.now(),
            ...sessionPatch,
        },
        me: {
            user_id: 7,
            is_host: true,
            is_participant: true,
            division: 'rx',
            cumulative_rounds: empty ? 0 : 6,
            cumulative_reps: empty ? 0 : 4,
            finished_at_ms: null,
        },
        leaderboard: empty
            ? { rx: [], scaled: [] }
            : {
                rx: [
                    { rank: 1, user_id: 1, name: '서윤', division: 'rx', rounds: 8, reps: 2, finished: false, elapsed_ms: null, total_reps: 82 },
                    { rank: 3, user_id: 7, name: '나', division: 'rx', rounds: 6, reps: 4, finished: false, elapsed_ms: null, total_reps: 64 },
                ],
                scaled: [
                    { rank: 1, user_id: 3, name: '하늘', division: 'scaled', rounds: 6, reps: 8, finished: false, elapsed_ms: null, total_reps: 68 },
                ],
            },
    };
}

function renderLive(path: string): void {
    render(
        <ThemeProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/live" element={<LiveSessionPage />} />
                    <Route path="/live/:sessionId" element={<LiveSessionPage />} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>,
    );
}

describe('live constitution UI', () => {
    beforeEach(() => {
        localStorage.clear();
        installMatchMedia(false);
        vi.mocked(liveApi.time).mockResolvedValue({ server_time_ms: Date.now() });
        vi.mocked(liveApi.get).mockReset();
        vi.mocked(liveApi.end).mockReset();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('shows the feed with one filled action and no sync telemetry', async () => {
        localStorage.setItem('wodybody.live.recent', JSON.stringify([
            { id: 12, title: '아침 AMRAP', workout_type: 'amrap', duration_sec: 600, status: 'live', reps_per_round: 10 },
        ]));
        vi.mocked(liveApi.get).mockResolvedValue(view());
        renderLive('/live');
        expect(await screen.findByRole('button', { name: '세션 만들기' })).toBeInTheDocument();
        expect(await screen.findByText('참가 3명')).toBeInTheDocument();
        expect(screen.getByText('LIVE')).toBeInTheDocument();
        expect(screen.queryByText(/RTT|보정|샘플|영상 없음/)).not.toBeInTheDocument();
        expect(document.querySelectorAll('[data-point="fill"]')).toHaveLength(1);
        expect(screen.getByRole('button', { name: '세션 만들기' })).toHaveStyle({ minHeight: '48px' });
        fireEvent.click(screen.getByRole('button', { name: '세션 만들기' }));
        expect(await screen.findByRole('button', { name: '만들고 참가' })).toBeInTheDocument();
        expect(document.querySelectorAll('[data-point="fill"]')).toHaveLength(1);
    });

    it('renders the session, fullscreen timer, and host sheet', async () => {
        vi.mocked(liveApi.get).mockResolvedValue(view());
        vi.mocked(liveApi.end).mockResolvedValue(view({
            session: { status: 'ended', started_at_ms: Date.now() - 600_000 },
        }));
        renderLive('/live/12');
        expect(await screen.findByRole('button', { name: '전체 화면' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '뒤로' })).toBeInTheDocument();
        expect(screen.getByText('연결 대기 중')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '라운드 1 추가' })).toHaveStyle({ minHeight: '72px' });
        expect(screen.getAllByText('6 + 4').length).toBeGreaterThan(0);
        expect(screen.getByText('(64)')).toBeInTheDocument();
        expect(screen.queryByText(/RTT|보정|영상 없음/)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'close' })).not.toBeInTheDocument();
        for (const timer of screen.getAllByRole('timer')) {
            expect(timer.textContent ?? '').toMatch(/^\d{2}:\d{2}$/);
        }

        fireEvent.click(screen.getByRole('tab', { name: 'Scaled' }));
        expect(screen.getByText('하늘')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: '전체 화면' }));
        expect(await screen.findByRole('dialog', { name: '전체 화면 타이머' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '전체 화면 닫기' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '호스트 컨트롤' }));
        expect(await screen.findByRole('heading', { name: '호스트 컨트롤' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '세션 종료' }));
        expect(vi.mocked(liveApi.end)).toHaveBeenCalledWith(12);
    });

    it('uses the empty, error, and slow-loading finishes', async () => {
        vi.mocked(liveApi.get).mockResolvedValueOnce(view({ empty: true }));
        renderLive('/live/12');
        expect(await screen.findByText('아직 참가자가 없습니다')).toBeInTheDocument();
        expect(screen.getByText('디비전을 고르고 참가하면 순위가 표시됩니다.')).toBeInTheDocument();
        expect(screen.getByText('Rx와 Scaled는 따로 집계됩니다.')).toBeInTheDocument();
        cleanup();

        vi.mocked(liveApi.get).mockRejectedValueOnce(new Error('database connection refused pq timeout'));
        renderLive('/live/12');
        expect(await screen.findByRole('alert')).toHaveTextContent('요청에 실패했습니다');
        expect(screen.getByRole('alert')).toHaveTextContent('연결을 확인하고 다시 시도하세요.');
        expect(screen.getByRole('alert')).not.toHaveTextContent(/database|timeout/);
        expect(screen.getByRole('button', { name: '다시 시도' })).toHaveStyle({ minHeight: '48px' });
        cleanup();

        vi.useFakeTimers();
        vi.mocked(liveApi.get).mockReturnValue(new Promise<LiveSessionView>(() => undefined));
        renderLive('/live/99');
        expect(screen.getByText('불러오는 중')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
        await act(async () => {
            await vi.advanceTimersByTimeAsync(3000);
        });
        expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    });

    it('pairs the ten-second warning color with words', async () => {
        vi.mocked(liveApi.get).mockResolvedValue(view({
            session: { started_at_ms: Date.now() - 595_000 },
        }));
        renderLive('/live/12');
        const warning = await screen.findByText('10초 이하');
        expect(warning).toHaveStyle({ color: 'rgb(251, 191, 36)' });
        expect(screen.getByRole('timer')).toHaveStyle({ color: 'rgb(251, 191, 36)' });
    });

    it('skips sheet motion when reduced motion is on', async () => {
        installMatchMedia(true);
        vi.mocked(liveApi.get).mockResolvedValue(view());
        renderLive('/live/12');
        fireEvent.click(await screen.findByRole('button', { name: '호스트 컨트롤' }));
        const heading = await screen.findByRole('heading', { name: '호스트 컨트롤' });
        expect(heading.closest('[data-motion-ms]')).toHaveAttribute('data-motion-ms', '0');
    });
});

describe('live source rules', () => {
    const files = [
        ...readdirSync(liveDir)
            .filter((name) => /\.(ts|tsx|css)$/.test(name) && !name.endsWith('.test.ts') && !name.endsWith('.test.tsx'))
            .map((name) => join(liveDir, name)),
        join(liveDir, '../LiveSessionPage.tsx'),
    ];

    it('keeps hex, icons, type, and motion inside the constitution', () => {
        const allowedHex = new Set(Object.values({
            canvas: tokensSafe(),
        }));
        for (const file of files) {
            const source = readFileSync(file, 'utf8');
            const name = file.split('/').pop() ?? file;
            if (name !== 'tokens.ts') {
                const hexes = source.match(/#[0-9A-Fa-f]{3,8}/g) ?? [];
                const allowed = name === 'liveMotion.css' ? ['#000000'] : [];
                expect(hexes.filter((hex) => !allowed.includes(hex.toUpperCase()) && !allowed.includes(hex))).toEqual([]);
                expect(source).not.toMatch(/rgba\s*\(/);
            } else {
                expect(source).toContain(allowedHex.values().next().value);
            }
            expect(source).not.toMatch(/backdrop-filter|backdropFilter|blur\(|translateY|shimmer|infinite|@keyframes(?! live-wod-enter)/);
            expect(source).not.toMatch(/aria-label=["']close["']/i);
            for (const match of source.matchAll(/fontWeight:\s*(\d+)/g)) {
                expect(['400', '600', '700']).toContain(match[1]);
            }
            for (const match of source.matchAll(/fontSize:\s*(\d+)/g)) {
                expect(Number(match[1])).toBeGreaterThanOrEqual(13);
            }
            for (const match of source.matchAll(/from '@mui\/icons-material\/([^']+)'/g)) {
                expect(match[1] === 'ErrorOutline' || match[1].endsWith('Outlined')).toBe(true);
            }
        }
        const css = readFileSync(join(liveDir, 'liveMotion.css'), 'utf8');
        const enter = css.match(/@keyframes live-wod-enter \{[^}]+\}/)?.[0] ?? '';
        expect(enter).toMatch(/opacity/);
        expect(enter).not.toMatch(/transform/);
        expect(css).toMatch(/180ms cubic-bezier\(0, 0, 0\.2, 1\)/);
        expect(css).toMatch(/scale\(0\.98\)/);
        expect(css).not.toMatch(/translate|spring|shimmer/);
    });
});

function tokensSafe(): string {
    return '#000000';
}
