import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { PersonalStats } from '../types';
import { personalStatsApi, workoutRecordsApi } from '../utils/api';
import MuiPersonalRecordsPage from './MuiPersonalRecordsPage';

vi.mock('../utils/api', () => ({
    workoutRecordsApi: { getUserRecords: vi.fn() },
    personalStatsApi: { getStats: vi.fn() },
}));

const zeroRecordStats: PersonalStats = {
    total_workouts: 0,
    average_time: 0,
    best_time: 0,
    programs_completed: 0,
    recent_improvement: 0,
    program_stats: {},
};

function renderHistory() {
    render(
        <ThemeProvider>
            <MemoryRouter>
                <MuiPersonalRecordsPage />
            </MemoryRouter>
        </ThemeProvider>,
    );
}

function expectSafeZeroSummary() {
    expect(screen.getByText('0회')).toBeInTheDocument();
    expect(screen.getAllByText('0초').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
}

describe('MuiPersonalRecordsPage summary stats', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.mocked(workoutRecordsApi.getUserRecords).mockResolvedValue({ records: [], total_count: 0 });
        vi.mocked(personalStatsApi.getStats).mockReset();
    });

    it('renders 0회, 0초, 0% when getStats returns missing fields', async () => {
        vi.mocked(personalStatsApi.getStats).mockResolvedValue({} as PersonalStats);
        renderHistory();
        expect(await screen.findByText('총 운동')).toBeInTheDocument();
        expectSafeZeroSummary();
    });

    it('renders 0회, 0초, 0% for a 0-record stats response', async () => {
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(zeroRecordStats);
        renderHistory();
        expect(await screen.findByText('총 운동')).toBeInTheDocument();
        expectSafeZeroSummary();
    });

    it('keeps history sort buttons at least 44px tall', async () => {
        vi.mocked(personalStatsApi.getStats).mockResolvedValue(zeroRecordStats);
        renderHistory();
        const recent = await screen.findByRole('button', { name: '최신순' });
        const best = screen.getByRole('button', { name: '최고 기록' });
        expect(Number.parseFloat(getComputedStyle(recent).minHeight)).toBeGreaterThanOrEqual(44);
        expect(Number.parseFloat(getComputedStyle(best).minHeight)).toBeGreaterThanOrEqual(44);
    });
});
