import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { seoulToday } from '../lib/wodTitleDate';
import { exerciseApi, personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import MuiTodayPage from './MuiTodayPage';

vi.mock('../utils/api', () => ({
    todayApi: {
        getToday: vi.fn(),
        refresh: vi.fn(),
        skip: vi.fn(),
        complete: vi.fn(),
    },
    workoutRecordsApi: { getUserRecords: vi.fn() },
    personalStatsApi: { getStats: vi.fn() },
    exerciseApi: { getProgramExercises: vi.fn() },
}));

const stats = {
    total_workouts: 0,
    average_time: 0,
    best_time: 0,
    programs_completed: 0,
    recent_improvement: 0,
    program_stats: {},
};

function renderToday(difficulty: string, intensity: string) {
    const day = seoulToday();
    const month = String(day.getMonth() + 1).padStart(2, '0');
    const date = String(day.getDate()).padStart(2, '0');
    const iso = `${day.getFullYear()}-${month}-${date}`;
    vi.mocked(todayApi.getToday).mockResolvedValue({
        id: 1,
        user_id: 1,
        assignment_date: iso,
        program_id: 18,
        source: 'fallback',
        ai_rationale: '오늘 날짜의 WOD입니다.',
        intensity_hint: intensity,
        duration_estimate_minutes: 20,
        refresh_count: 0,
        completed_at: null,
        skipped_at: null,
        feedback: {},
        program: {
            id: 18,
            title: `${iso} M-Fit`,
            difficulty,
            created_at: `${iso}T09:00:00`,
        },
    });
    render(
        <ThemeProvider>
            <MemoryRouter>
                <MuiTodayPage goPreferences={() => undefined} />
            </MemoryRouter>
        </ThemeProvider>,
    );
}

describe('today workout labels', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.mocked(workoutRecordsApi.getUserRecords).mockResolvedValue({ records: [], total_count: 0 });
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(stats);
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
    });

    it('shows Korean labels and does not change the stored codes', async () => {
        renderToday('intermediate', 'moderate');
        expect(await screen.findByText(/중급/)).toBeInTheDocument();
        expect(screen.getByText(/강도 보통/)).toBeInTheDocument();
        expect(screen.queryByText(/intermediate/)).not.toBeInTheDocument();
        expect(screen.queryByText(/moderate/)).not.toBeInTheDocument();
        expect(vi.mocked(todayApi.getToday).mock.calls).toHaveLength(1);
    });

    it('shows an unknown code as-is', async () => {
        renderToday('elite', 'max');
        expect(await screen.findByText(/elite/)).toBeInTheDocument();
        expect(screen.getByText(/강도 max/)).toBeInTheDocument();
    });
});
