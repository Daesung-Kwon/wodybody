import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { LocaleProvider } from '../contexts/LocaleContext';
import { exerciseApi, personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import { wbSize } from '../theme/constitution';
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

const here = dirname(fileURLToPath(import.meta.url));

function readSrc(relativePath: string): string {
    return readFileSync(resolve(here, relativePath), 'utf8');
}

const stats = {
    total_workouts: 0,
    average_time: 0,
    best_time: 0,
    programs_completed: 0,
    recent_improvement: 0,
    program_stats: {},
};

function assignment() {
    return {
        id: 1,
        user_id: 1,
        assignment_date: '2026-12-22',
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
            title: '2026-12-22 Engine',
            difficulty: 'intermediate',
            created_at: '2026-12-22T08:00:00',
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

describe('MuiTodayPage tab-bar clearance and short-viewport spacing', () => {
    beforeEach(() => {
        sessionStorage.clear();
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        vi.mocked(todayApi.getToday).mockResolvedValue(assignment());
        vi.mocked(workoutRecordsApi.getUserRecords).mockResolvedValue({ records: [], total_count: 0 });
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(stats);
        vi.mocked(exerciseApi.getProgramExercises).mockResolvedValue({ exercises: [] });
    });

    it('keeps the start CTA, track tabs, crew link, and crew card on the today screen', async () => {
        renderToday();
        expect(await screen.findByRole('button', { name: '운동 시작하기' })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: '입문' })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: '맨몸' })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: '덤벨' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '크루 방' })).toHaveAttribute('href', '/host/new');
        expect(screen.getByRole('button', { name: /크루와 함께하기/ })).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 1, name: '오늘의 운동' })).toBeInTheDocument();
    });

    it('reserves today-page bottom padding of at least tab bar + safe area + 24px', () => {
        const css = readSrc('../index.css');
        const page = readSrc('./MuiTodayPage.tsx');

        expect(css).toMatch(/--wb-today-tab-clearance:\s*calc\(\s*var\(--wb-tab-bar-height\)\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\s*\+\s*24px\s*\)/);
        expect(css).toMatch(/\.wb-today-page\s*\{[^}]*padding-bottom:\s*var\(--wb-today-tab-clearance\)/s);
        expect(page).toMatch(/wb-today-page/);
        expect(page).toMatch(/var\(--wb-today-tab-clearance\)/);
        expect(wbSize.tabBar).toBe(64);
    });

    it('compacts /today vertical spacing on short viewports up to 640px tall', () => {
        const page = readSrc('./MuiTodayPage.tsx');
        const tracks = readSrc('./today/TrackSegment.tsx');
        const rows = readSrc('./today/MovementRow.tsx');

        expect(page).toMatch(/@media \(max-height: 640px\)/);
        expect(page).not.toMatch(/@media \(max-height: 620px\)/);
        expect(tracks).toMatch(/@media \(max-height: 640px\)/);
        expect(rows).toMatch(/@media \(max-height: 640px\)/);
        expect(page).toMatch(/data-today-wod-card/);
        expect(page).toMatch(/data-today-start/);
    });

    it('keeps today Korean copy wrapping with keep-all and constitution font weights', async () => {
        renderToday();
        const heading = await screen.findByRole('heading', { level: 1, name: '오늘의 운동' });
        const start = screen.getByRole('button', { name: '운동 시작하기' });
        const crew = screen.getByRole('button', { name: /크루와 함께하기/ });

        expect(getComputedStyle(heading).fontWeight === '700' || getComputedStyle(heading).fontWeight === 'bold').toBe(true);
        expect(Number(getComputedStyle(start).minHeight.replace('px', ''))).toBeGreaterThanOrEqual(44);
        expect(Number(getComputedStyle(crew).minHeight.replace('px', ''))).toBeGreaterThanOrEqual(44);

        const page = readSrc('./MuiTodayPage.tsx');
        expect(page).toMatch(/wordBreak:\s*'keep-all'/);
        expect(page).not.toMatch(/fontWeight:\s*800/);
        expect(page).not.toMatch(/fontWeight:\s*500/);
    });
});
