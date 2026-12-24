import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { LocaleProvider } from '../../contexts/LocaleContext';
import LandingPage from './LandingPage';

const HANGUL = /[\uAC00-\uD7A3]/;

function renderLanding() {
    render(
        <ThemeProvider>
            <LocaleProvider>
                <MemoryRouter initialEntries={['/']}>
                    <Routes>
                        <Route path="/" element={<LandingPage />} />
                    </Routes>
                </MemoryRouter>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

function setWidth(width: number) {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
}

describe('landing page language consistency', () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('wb-track', 'bodyweight');
    });

    for (const width of [390, 1280]) {
        it(`en at ${width}px: no Korean text on the landing page`, () => {
            setWidth(width);
            localStorage.setItem('wb-lang', 'en');
            renderLanding();
            expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
            expect(document.body.textContent ?? '').not.toMatch(HANGUL);
        });

        it(`en at ${width}px: notify dialog is English and keeps the same close behaviour`, () => {
            setWidth(width);
            localStorage.setItem('wb-lang', 'en');
            renderLanding();
            const notify = screen.getAllByRole('button', { name: 'Notify me' });
            expect(notify).toHaveLength(2);
            fireEvent.click(notify[0]);
            expect(document.body.textContent ?? '').not.toMatch(HANGUL);
            fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        });

        it(`ko at ${width}px: Korean labels are preserved`, () => {
            setWidth(width);
            localStorage.setItem('wb-lang', 'ko');
            renderLanding();
            expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login');
            expect(screen.getByRole('heading', { name: '멤버십' })).toBeInTheDocument();
            expect(screen.getAllByRole('button', { name: '알림 받기' })).toHaveLength(2);
            expect(screen.getByRole('link', { name: '이용약관' })).toHaveAttribute('href', '/terms');
            expect(screen.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', '/privacy');
            expect(screen.getByText('₩4,900~₩9,900/월')).toBeInTheDocument();
            fireEvent.click(screen.getAllByRole('button', { name: '알림 받기' })[1]);
            expect(screen.getByText('관심 등록 완료')).toBeInTheDocument();
            expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
        });
    }

    it('en: membership prices use the English month suffix', () => {
        setWidth(1280);
        localStorage.setItem('wb-lang', 'en');
        renderLanding();
        expect(screen.getByText('₩4,900~₩9,900/mo')).toBeInTheDocument();
        expect(screen.getByText('₩19,900~₩29,900/mo')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');
        expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    });
});
