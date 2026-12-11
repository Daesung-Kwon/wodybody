import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import MuiPersonalStatsComponent from './MuiPersonalStatsComponent';
import { ThemeProvider } from '../theme/ThemeProvider';

test('renders four stat tiles with units and no gradient', () => {
    const onSetGoal = vi.fn();
    const stats = {
        total_workouts: 3,
        average_time: 125,
        best_time: 90,
        recent_improvement: 0,
        programs_completed: 0,
        program_stats: {},
    };

    const { container } = render(
        <ThemeProvider>
            <MuiPersonalStatsComponent stats={stats} onSetGoal={onSetGoal} />
        </ThemeProvider>,
    );

    // 라벨 4개
    expect(screen.getByText('총 운동 횟수')).toBeInTheDocument();
    expect(screen.getByText('평균 기록')).toBeInTheDocument();
    expect(screen.getByText('최고 기록')).toBeInTheDocument();
    expect(screen.getByText('최근 개선도')).toBeInTheDocument();

    // 값
    expect(screen.getByText('3회')).toBeInTheDocument();
    expect(screen.getByText('2분 5초')).toBeInTheDocument();
    expect(screen.getByText('1분 30초')).toBeInTheDocument();
    expect(screen.getByText('0.0%')).toBeInTheDocument();

    // 그라데이션 없음: getComputedStyle 체크
    const allElements = container.querySelectorAll('*');
    for (const el of Array.from(allElements)) {
        const bg = window.getComputedStyle(el).backgroundImage;
        expect(bg.toLowerCase()).not.toContain('gradient');
    }

    // 그라데이션 없음: innerHTML 체크
    expect(container.innerHTML).not.toContain('linear-gradient');
});
