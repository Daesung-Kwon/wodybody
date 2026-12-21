import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AuthProvider } from '../../contexts/AuthContext';
import { LocaleProvider } from '../../contexts/LocaleContext';
import { seoulToday } from '../../lib/wodTitleDate';
import { exerciseApi, todayApi } from '../../utils/api';
import { setAccessToken } from '../../lib/tokenStore';
import { assignmentDate, dayIndexForDate, poolWodFor } from '../../lib/wodPool';
import { writeTimerSession } from '../../lib/todaySession';
import { baseMovesFromWod } from '../../lib/movementSwap';
import TimerPage from './TimerPage';

vi.mock('../../utils/api', () => ({
    todayApi: {
        getToday: vi.fn(),
        complete: vi.fn(),
    },
    exerciseApi: { getProgramExercises: vi.fn() },
    userApi: {
        getProfile: vi.fn(),
        logout: vi.fn(),
    },
    setGlobalRedirectToLogin: vi.fn(),
}));

function todayAssignment() {
    const day = seoulToday();
    const month = String(day.getMonth() + 1).padStart(2, '0');
    const date = String(day.getDate()).padStart(2, '0');
    const iso = `${day.getFullYear()}-${month}-${date}`;
    return {
        id: 1,
        user_id: 1,
        assignment_date: iso,
        program_id: 17,
        source: 'fallback',
        ai_rationale: null,
        intensity_hint: 'moderate',
        duration_estimate_minutes: 20,
        refresh_count: 0,
        completed_at: null,
        skipped_at: null,
        feedback: {},
        program: {
            id: 17,
            title: `${iso} Engine`,
            difficulty: 'intermediate',
            created_at: `${iso}T08:00:00`,
        },
    };
}

function staleAssignment() {
    return {
        ...todayAssignment(),
        assignment_date: '2026-10-17',
        program: {
            id: 17,
            title: '10/17(금) M-Fit',
            difficulty: 'intermediate',
            created_at: '2026-10-17T09:00:00',
        },
    };
}

function renderTimer() {
    render(
        <ThemeProvider>
            <LocaleProvider>
                <AuthProvider onRedirectToLogin={() => undefined}>
                    <MemoryRouter>
                        <TimerPage />
                    </MemoryRouter>
                </AuthProvider>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

async function loginAsTester() {
    await setAccessToken('test-token');
    const { userApi } = await import('../../utils/api');
    vi.mocked(userApi.getProfile).mockResolvedValue({ id: 1, email: 'a@b.c', name: '민수' });
}

function writeTodaySession(lang: 'ko' | 'en') {
    const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
    if (!wod) throw new Error('missing pool WOD');
    writeTimerSession({
        dateKey: '2026-12-21',
        track: 'bodyweight',
        lang,
        title: wod.title,
        durationMinutes: wod.durationMinutes,
        moves: baseMovesFromWod(wod, lang),
    });
    return wod;
}

describe('TimerPage CDO pause rule', () => {
    beforeEach(async () => {
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        localStorage.setItem('wb-track', 'bodyweight');
        await setAccessToken(null);
        vi.mocked(todayApi.getToday).mockClear();
        vi.mocked(todayApi.complete).mockClear();
        vi.mocked(todayApi.getToday).mockResolvedValue(todayAssignment());
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
        vi.mocked(todayApi.complete).mockResolvedValue({
            message: 'ok',
            record_id: 1,
            assignment: todayAssignment(),
        });
    });

    it('shows pause while running and reset only after pause', async () => {
        await loginAsTester();
        renderTimer();
        expect(await screen.findByRole('button', { name: '일시정지' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '리셋' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '일시정지' }));
        await waitFor(() => {
            expect(screen.getByRole('button', { name: '리셋' })).toBeInTheDocument();
        });
        expect(screen.getByRole('button', { name: '계속하기' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '일시정지' })).not.toBeInTheDocument();
    });

    it('lets a guest start the public WOD timer without login', async () => {
        renderTimer();
        expect(await screen.findByRole('button', { name: '일시정지' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '일시정지' })).toBeInTheDocument();
        expect(todayApi.getToday).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: '일시정지' }));
        expect(await screen.findByRole('button', { name: '리셋' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '운동 완료' }));
        expect(await screen.findByText('기록이 완료되었습니다')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '로그인해서 저장' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '홈으로' })).toBeInTheDocument();
        expect(todayApi.complete).not.toHaveBeenCalled();
    });

    it('shows English timer controls when the language is EN', async () => {
        localStorage.setItem('wb-lang', 'en');
        const wod = writeTodaySession('en');
        renderTimer();
        expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument();
        expect(screen.getByText(wod.title.en)).toBeInTheDocument();
        expect(screen.getByText('Time remaining')).toBeInTheDocument();
        expect(screen.getAllByText('Round 1').length).toBeGreaterThan(0);
        expect(screen.getByRole('button', { name: 'Round +1' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Finish workout' })).toBeInTheDocument();
        expect(screen.queryByText('남은 시간')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '일시정지' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
        expect(await screen.findByRole('button', { name: 'Resume' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }));
        expect(await screen.findByText('Workout complete')).toBeInTheDocument();
        expect(screen.getByText('1 round')).toBeInTheDocument();
    });

    it('shows the pool WOD title for a logged-in timer even when the API program is stale', async () => {
        vi.mocked(todayApi.getToday).mockResolvedValue(staleAssignment());
        await loginAsTester();
        const wod = writeTodaySession('ko');
        renderTimer();
        expect(await screen.findByRole('button', { name: '일시정지' })).toBeInTheDocument();
        expect(todayApi.getToday).toHaveBeenCalled();
        expect(screen.getByText(wod.title.ko)).toBeInTheDocument();
        expect(screen.queryByText('타이머')).not.toBeInTheDocument();
    });
});
