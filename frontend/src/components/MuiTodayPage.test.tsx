import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { LocaleProvider } from '../contexts/LocaleContext';
import { seoulToday } from '../lib/wodTitleDate';
import { exerciseApi, personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import { assignmentDate, dayIndexForDate, poolWodFor } from '../lib/wodPool';
import { getMovement } from '../lib/catalog';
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
            <LocaleProvider>
                <MemoryRouter>
                    <MuiTodayPage goPreferences={() => undefined} />
                </MemoryRouter>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('MuiTodayPage dated WOD', () => {
    beforeEach(() => {
        sessionStorage.clear();
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        vi.mocked(workoutRecordsApi.getUserRecords).mockResolvedValue({ records: [], total_count: 0 });
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(stats);
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
        vi.mocked(todayApi.refresh).mockRejectedValue(new Error('offline'));
        vi.mocked(todayApi.skip).mockRejectedValue(new Error('offline'));
    });

    it('falls back to the 30-day pool when the API program is not for today', async () => {
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment('10/17(금) M-Fit', '2026-10-17T09:00:00'),
        );
        renderToday();
        const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('오늘의 운동');
        expect(screen.getByText(wod!.title.ko)).toBeInTheDocument();
        expect(screen.queryByText('10/17(금) M-Fit')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: '운동 시작하기' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '크루 방' })).toHaveAttribute('href', '/host/new');
        expect(todayApi.getToday).toHaveBeenCalled();
    });

    it('shows the pool WOD even when the API returns a dated program for today', async () => {
        const day = seoulToday();
        const month = String(day.getMonth() + 1).padStart(2, '0');
        const date = String(day.getDate()).padStart(2, '0');
        const title = `${day.getFullYear()}-${month}-${date} Engine`;
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment(title, `${day.getFullYear()}-${month}-${date}T08:00:00`),
        );
        renderToday();
        const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        await waitFor(() => {
            expect(screen.getByText(wod!.title.ko)).toBeInTheDocument();
        });
        expect(screen.getByRole('button', { name: '운동 시작하기' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    });

    it('switches tracks without dropping the start button', async () => {
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment('10/17(금) M-Fit', '2026-10-17T09:00:00'),
        );
        renderToday();
        expect(await screen.findByRole('tab', { name: '맨몸' })).toHaveAttribute('aria-selected', 'true');
        fireEvent.click(screen.getByRole('tab', { name: '입문' }));
        const starter = poolWodFor(dayIndexForDate(assignmentDate()), 'starter');
        expect(await screen.findByText(starter!.title.ko)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '운동 시작하기' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('tab', { name: '덤벨' }));
        const dumbbell = poolWodFor(dayIndexForDate(assignmentDate()), 'dumbbell');
        expect(await screen.findByText(dumbbell!.title.ko)).toBeInTheDocument();
    });

    it('opens a movement sheet and applies a home swap', async () => {
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment('10/17(금) M-Fit', '2026-10-17T09:00:00'),
        );
        renderToday();
        const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        const first = getMovement(wod!.movements[0].movementId);
        fireEvent.click(await screen.findByRole('button', { name: first!.name.ko }));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('10초 동작 영상 보기')).toBeInTheDocument();
        expect(screen.queryByText(/↗/)).toBeNull();
        fireEvent.click(screen.getAllByRole('button', { name: /이 동작으로 바꾸기/ })[0]);
        expect(await screen.findByText('대안')).toBeInTheDocument();
    });

    it('does not carry a swap into Another WOD', async () => {
        vi.mocked(todayApi.getToday).mockResolvedValue(
            assignment('10/17(금) M-Fit', '2026-10-17T09:00:00'),
        );
        vi.mocked(todayApi.refresh).mockRejectedValue(new Error('offline'));
        renderToday();
        const firstWod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        const first = getMovement(firstWod!.movements[0].movementId);
        fireEvent.click(await screen.findByRole('button', { name: first!.name.ko }));
        fireEvent.click(screen.getAllByRole('button', { name: /이 동작으로 바꾸기/ })[0]);
        expect(await screen.findByText('대안')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: '다른 운동' }));
        const nextWod = poolWodFor(dayIndexForDate(assignmentDate()) + 1, 'bodyweight');
        expect(await screen.findByText(nextWod!.title.ko)).toBeInTheDocument();
        expect(screen.queryByText('대안')).not.toBeInTheDocument();
        const nextFirst = getMovement(nextWod!.movements[0].movementId);
        expect(screen.getByRole('button', { name: nextFirst!.name.ko })).toBeInTheDocument();
    });
});
