import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AuthProvider } from '../../contexts/AuthContext';
import { seoulToday } from '../../lib/wodTitleDate';
import { exerciseApi, todayApi } from '../../utils/api';
import { setAccessToken } from '../../lib/tokenStore';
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

function renderTimer() {
    render(
        <ThemeProvider>
            <AuthProvider onRedirectToLogin={() => undefined}>
                <MemoryRouter>
                    <TimerPage />
                </MemoryRouter>
            </AuthProvider>
        </ThemeProvider>,
    );
}

describe('TimerPage CDO pause rule', () => {
    beforeEach(async () => {
        localStorage.clear();
        await setAccessToken(null);
        vi.mocked(todayApi.getToday).mockResolvedValue(todayAssignment());
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
        vi.mocked(todayApi.complete).mockResolvedValue({
            message: 'ok',
            record_id: 1,
            assignment: todayAssignment(),
        });
    });

    it('shows pause while running and reset only after pause', async () => {
        localStorage.setItem('access_token', 'test-token');
        const { userApi } = await import('../../utils/api');
        vi.mocked(userApi.getProfile).mockResolvedValue({ id: 1, email: 'a@b.c', name: '민수' });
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
});
