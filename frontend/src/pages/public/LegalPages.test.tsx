import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import TermsPage from './TermsPage';
import PrivacyPage from './PrivacyPage';
import LandingPage from './LandingPage';
import FakeDoorDone from './FakeDoorDone';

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
        expect(screen.getByText(/정식 유료 출시 전에 법적 약관을 확정하는 중입니다/)).toBeInTheDocument();
        expect(screen.queryByText(/가짜 문/)).not.toBeInTheDocument();
        expect(screen.queryByText(/G3/)).not.toBeInTheDocument();
        expect(screen.queryByText(/G4/)).not.toBeInTheDocument();
        expect(screen.queryByText(/\[운영자\]/)).not.toBeInTheDocument();
        expect(screen.queryByText(/2026-11-22/)).not.toBeInTheDocument();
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
        expect(screen.getByText(/정식 유료 출시 전에 개인정보처리방침을 확정하는 중입니다/)).toBeInTheDocument();
        expect(screen.queryByText(/G3/)).not.toBeInTheDocument();
        expect(screen.queryByText(/G4/)).not.toBeInTheDocument();
        expect(screen.queryByText(/G1-a/)).not.toBeInTheDocument();
    });

    it('shows fake-door plans and legal links on landing', () => {
        localStorage.setItem('wb-lang', 'ko');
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

    it('shows opaque interest confirmation copy without email collection', () => {
        render(
            <ThemeProvider>
                <FakeDoorDone open plan="standard" windowClass="expanded" onClose={() => undefined} />
            </ThemeProvider>,
        );
        expect(screen.getByText('관심 등록 완료')).toBeInTheDocument();
        expect(screen.getByText('현재 준비 중인 기능입니다')).toBeInTheDocument();
        expect(screen.getByText(/별도 개인정보는 수집하지 않습니다/)).toBeInTheDocument();
        expect(screen.queryByLabelText(/이메일/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    });
});
