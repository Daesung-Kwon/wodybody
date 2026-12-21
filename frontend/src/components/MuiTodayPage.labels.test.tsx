import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { LocaleProvider } from '../contexts/LocaleContext';
import { seoulToday } from '../lib/wodTitleDate';
import { exerciseApi, personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import { assignmentDate, dayIndexForDate, poolWodFor } from '../lib/wodPool';
import { getMovement } from '../lib/catalog';
import { visibleSwaps } from '../lib/movementSwap';
import { TODAY_COPY } from '../lib/todayCopy';
import MuiTodayPage from './MuiTodayPage';
import LangToggle from './today/LangToggle';
import { useLocale } from '../contexts/LocaleContext';

function HeaderToggle() {
    const { lang, toggle } = useLocale();
    return <LangToggle lang={lang} onToggle={toggle} />;
}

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

function renderToday() {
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
        intensity_hint: 'moderate',
        duration_estimate_minutes: 20,
        refresh_count: 0,
        completed_at: null,
        skipped_at: null,
        feedback: {},
        program: {
            id: 18,
            title: `${iso} M-Fit`,
            difficulty: 'intermediate',
            created_at: `${iso}T09:00:00`,
        },
    });
    render(
        <ThemeProvider>
            <LocaleProvider>
                <MemoryRouter>
                    <HeaderToggle />
                    <MuiTodayPage goPreferences={() => undefined} />
                </MemoryRouter>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('today workout labels', () => {
    beforeEach(() => {
        sessionStorage.clear();
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        vi.mocked(workoutRecordsApi.getUserRecords).mockResolvedValue({ records: [], total_count: 0 });
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(stats);
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
    });

    it('shows Korean pool copy and does not change stored API codes', async () => {
        renderToday();
        expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('오늘의 운동');
        expect(screen.getByRole('tab', { name: '맨몸' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '다른 운동' })).toBeInTheDocument();
        const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        const meta = screen.getByText(wod!.metaLine.ko);
        expect(meta).toBeInTheDocument();
        expect(meta).not.toHaveStyle({ whiteSpace: 'nowrap' });
        expect(screen.queryByText(/AMRAP/)).not.toBeInTheDocument();
        expect(screen.queryByText(/intermediate/)).not.toBeInTheDocument();
        expect(vi.mocked(todayApi.getToday).mock.calls).toHaveLength(1);
    });

    it('toggles to English labels', async () => {
        renderToday();
        expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('오늘의 운동');
        fireEvent.click(screen.getByRole('button', { name: '언어 전환' }));
        expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent("Today's WOD");
        expect(screen.getByRole('tab', { name: 'Bodyweight' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Another WOD' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'AI recommendation consent' })).toBeInTheDocument();
        expect(localStorage.getItem('wb-lang')).toBe('en');
    });

    it('relocalizes the swap toast when the language changes', async () => {
        renderToday();
        const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        const first = getMovement(wod!.movements[0].movementId);
        const swap = visibleSwaps(first!.swaps, wod!.movements.map((move) => move.movementId))[0];
        const target = getMovement(swap.targetId);
        fireEvent.click(await screen.findByRole('button', { name: first!.name.ko }));
        fireEvent.click(screen.getAllByRole('button', { name: /이 동작으로 바꾸기/ })[0]);
        expect(await screen.findByText(TODAY_COPY.ko.swappedStatus(first!.name.ko, target!.name.ko))).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '언어 전환' }));
        expect(await screen.findByText(TODAY_COPY.en.swappedStatus(first!.name.en, target!.name.en))).toBeInTheDocument();
        expect(screen.queryByText(TODAY_COPY.ko.swappedStatus(first!.name.ko, target!.name.ko))).not.toBeInTheDocument();
    });
});
