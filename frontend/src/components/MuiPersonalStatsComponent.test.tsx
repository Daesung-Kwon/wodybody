import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import MuiPersonalStatsComponent from './MuiPersonalStatsComponent';

const stats = {
    total_workouts: 12,
    average_time: 754,
    best_time: 512,
    programs_completed: 4,
    recent_improvement: 8.3,
    program_stats: {},
};

describe('personal stats flat card', () => {
    it('renders one 2x2 surface and a plain improvement chip', () => {
        const { container } = render(
            <ThemeProvider>
                <MuiPersonalStatsComponent stats={stats} onSetGoal={() => undefined} />
            </ThemeProvider>,
        );

        expect(screen.getByText('개인 통계')).toBeInTheDocument();
        expect(screen.getByText('총 운동 횟수')).toBeInTheDocument();
        expect(screen.getByText('평균 기록')).toBeInTheDocument();
        expect(screen.getByText('최고 기록')).toBeInTheDocument();
        expect(screen.getByText('최근 개선도')).toBeInTheDocument();
        expect(screen.getByText('최근 8.3% 개선')).toBeInTheDocument();
        expect(screen.queryByText(/개선됨/)).not.toBeInTheDocument();
        expect(screen.queryByText(/🎉/)).not.toBeInTheDocument();

        const grid = container.querySelector('[data-testid="personal-stats-grid"]');
        expect(grid).not.toBeNull();
        expect(getComputedStyle(grid as Element).gridTemplateColumns).toContain('1fr');
        expect(container.innerHTML).not.toMatch(/linear-gradient/i);
        expect(container.querySelectorAll('[data-testid="personal-stats-card"]')).toHaveLength(1);
    });
});
