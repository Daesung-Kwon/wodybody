import { render, screen, waitFor } from '@testing-library/react';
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

function assignment(title: string, createdAt: string) {
    return {
        id: 1,
        user_id: 1,
        assignment_date: '2026-12-10',
        program_id: 17,
        source: 'fallback',
        ai_rationale: '오늘은 가용 후보 중 무작위로 선정했습니다.',
        intensity_hint: 'moderate',
        duration_estimate_minutes: 20,
        refresh_count: 0,
        completed_at: null,
        skipped_at: null,
        feedback: {},
        program: {
            id: 17,
            title,
            difficulty: 'intermediate',
            created_at: createdAt,
        },
    };
}

function renderToday() {
    render(
        <ThemeProvider>
            <MemoryRouter>
                <MuiTodayPage goPreferences={() => undefined} />
            </MemoryRouter>
        </ThemeProvider>,
    );
}

describe('MuiTodayPage dated WOD', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.mocked(workoutRecordsApi.getUserRecords).mockResolvedValue({ records: [], total_count: 0 });
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(stats);
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
    });

    it('hides an older dated title and offers a way to make today\'s WOD', async () => {
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment('10/17(금) M-Fit', '2026-10-17T09:00:00'),
        );
        renderToday();
        expect(await screen.findByText('오늘 등록된 WOD가 없습니다')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'WOD 직접 고르기' })).toBeInTheDocument();
        expect(screen.queryByText('10/17(금) M-Fit')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '운동 시작하기' })).not.toBeInTheDocument();
    });

    it('shows a WOD whose title date is today', async () => {
        const day = seoulToday();
        const month = String(day.getMonth() + 1).padStart(2, '0');
        const date = String(day.getDate()).padStart(2, '0');
        const title = `${day.getFullYear()}-${month}-${date} Engine`;
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment(title, `${day.getFullYear()}-${month}-${date}T08:00:00`),
        );
        renderToday();
        await waitFor(() => {
            expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
        });
        expect(screen.getByRole('button', { name: '운동 시작하기' })).toBeInTheDocument();
    });
});
