import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { seoulToday } from '../../lib/wodTitleDate';
import { exerciseApi, todayApi } from '../../utils/api';
import TimerPage from './TimerPage';

vi.mock('../../utils/api', () => ({
    todayApi: {
        getToday: vi.fn(),
        complete: vi.fn(),
    },
    exerciseApi: { getProgramExercises: vi.fn() },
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

describe('TimerPage CDO pause rule', () => {
    beforeEach(() => {
        vi.mocked(todayApi.getToday).mockResolvedValue(todayAssignment());
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
        vi.mocked(todayApi.complete).mockResolvedValue({
            message: 'ok',
            record_id: 1,
            assignment: todayAssignment(),
        });
    });

    it('shows pause while running and reset only after pause', async () => {
        render(
            <ThemeProvider>
                <MemoryRouter>
                    <TimerPage />
                </MemoryRouter>
            </ThemeProvider>,
        );
        expect(await screen.findByRole('button', { name: '일시정지' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '리셋' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '일시정지' }));
        await waitFor(() => {
            expect(screen.getByRole('button', { name: '리셋' })).toBeInTheDocument();
        });
        expect(screen.queryByRole('button', { name: '일시정지' })).not.toBeInTheDocument();
    });
});
