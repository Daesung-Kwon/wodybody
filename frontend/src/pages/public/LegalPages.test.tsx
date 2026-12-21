import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import TermsPage from './TermsPage';
import PrivacyPage from './PrivacyPage';
import LandingPage from './LandingPage';

describe('public legal and landing', () => {
    it('renders terms draft notice without login', () => {
        render(
            <ThemeProvider>
                <MemoryRouter>
                    <TermsPage />
                </MemoryRouter>
            </ThemeProvider>,
        );
        expect(screen.getByRole('heading', { name: '이용약관' })).toBeInTheDocument();
        expect(screen.getByText(/법률 검토 전 초안입니다/)).toBeInTheDocument();
        expect(screen.getByText(/\[소유자 기입\]/)).toBeInTheDocument();
    });

    it('renders privacy draft notice without login', () => {
        render(
            <ThemeProvider>
                <MemoryRouter>
                    <PrivacyPage />
                </MemoryRouter>
            </ThemeProvider>,
        );
        expect(screen.getByRole('heading', { name: '개인정보처리방침' })).toBeInTheDocument();
        expect(screen.getByText(/법률 검토 전 초안입니다/)).toBeInTheDocument();
    });

    it('shows fake-door plans and legal links on landing', () => {
        render(
            <ThemeProvider>
                <MemoryRouter>
                    <LandingPage />
                </MemoryRouter>
            </ThemeProvider>,
        );
        expect(screen.getByRole('link', { name: '로그인' })).toBeInTheDocument();
        expect(screen.getByText('스탠다드')).toBeInTheDocument();
        expect(screen.getByText('AI 전담 PT')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '이용약관' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '개인정보처리방침' })).toBeInTheDocument();
    });
});
