import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { LocaleProvider } from '../../contexts/LocaleContext';
import { assignmentDate, dayIndexForDate, poolWodFor } from '../../lib/wodPool';
import { readTimerSession } from '../../lib/todaySession';
import LandingPage from './LandingPage';

function renderLanding() {
    render(
        <ThemeProvider>
            <LocaleProvider>
                <MemoryRouter initialEntries={['/']}>
                    <Routes>
                        <Route path="/" element={<LandingPage />} />
                        <Route path="/timer" element={<div>timer-route</div>} />
                        <Route path="/host/new" element={<div>host-new-route</div>} />
                    </Routes>
                </MemoryRouter>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('guest landing WOD', () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        localStorage.setItem('wb-track', 'bodyweight');
    });

    it('shows the same bodyweight pool WOD that the timer will open', () => {
        const wod = poolWodFor(dayIndexForDate(assignmentDate()), 'bodyweight');
        renderLanding();
        expect(screen.getByText(wod!.title.ko)).toBeInTheDocument();
        expect(screen.queryByText('Engine 20')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '오늘 WOD 시작하기' }));
        expect(screen.getByText('timer-route')).toBeInTheDocument();
        const session = readTimerSession();
        expect(session?.title.ko).toBe(wod!.title.ko);
        expect(session?.moves.map((move) => move.movementId)).toEqual(
            wod!.movements.map((move) => move.movementId),
        );
    });

    it('keeps today WOD as the primary CTA and links crew room creation', () => {
        renderLanding();
        expect(screen.getByRole('button', { name: '오늘 WOD 시작하기' })).toBeInTheDocument();
        const crew = screen.getByRole('link', { name: '크루 방 만들기' });
        expect(crew).toHaveAttribute('href', '/host/new');
        fireEvent.click(crew);
        expect(screen.getByText('host-new-route')).toBeInTheDocument();
    });
});
