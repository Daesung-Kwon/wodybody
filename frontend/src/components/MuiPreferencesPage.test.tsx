import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { LocaleProvider } from '../contexts/LocaleContext';
import { AuthProvider } from '../contexts/AuthContext';
import { preferencesApi } from '../utils/api';
import MuiPreferencesPage from './MuiPreferencesPage';

vi.mock('../utils/api', () => ({
    preferencesApi: {
        get: vi.fn(),
        update: vi.fn(),
    },
    pushApi: { register: vi.fn() },
    userApi: {
        getProfile: vi.fn(),
        logout: vi.fn(),
    },
    setGlobalRedirectToLogin: vi.fn(),
}));

vi.mock('../lib/tokenStore', () => ({
    getAccessToken: vi.fn().mockResolvedValue(null),
    setAccessToken: vi.fn(),
    peekAccessToken: vi.fn().mockReturnValue(null),
}));

function renderPreferences() {
    render(
        <ThemeProvider>
            <LocaleProvider>
                <AuthProvider onRedirectToLogin={() => undefined}>
                    <MemoryRouter>
                        <MuiPreferencesPage />
                    </MemoryRouter>
                </AuthProvider>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('preferences timezone label', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(preferencesApi.get).mockResolvedValue({
            goals: [],
            equipment: ['bodyweight'],
            available_minutes: 20,
            difficulty: 'intermediate',
            push_time: '09:00',
            timezone: 'Asia/Seoul',
            push_enabled: true,
        });
    });

    it('shows 시간대 in Korean and Timezone in English', async () => {
        localStorage.setItem('wb-lang', 'ko');
        renderPreferences();
        expect(await screen.findByLabelText('시간대')).toBeInTheDocument();
        expect(screen.queryByLabelText('Timezone')).not.toBeInTheDocument();
        expect(screen.getByText('AI 코치가 매일 추천에 활용합니다. 언제든 변경 가능해요.')).toHaveStyle({
            wordBreak: 'keep-all',
        });
    });

    it('keeps the English Timezone label when language is English', async () => {
        localStorage.setItem('wb-lang', 'en');
        renderPreferences();
        expect(await screen.findByLabelText('Timezone')).toBeInTheDocument();
        expect(screen.queryByLabelText('시간대')).not.toBeInTheDocument();
    });

    it('keeps preference chips at least 44px tall', async () => {
        localStorage.setItem('wb-lang', 'ko');
        renderPreferences();
        const chip = await screen.findByRole('button', { name: '체중 감량' });
        const style = getComputedStyle(chip);
        const minHeight = Number.parseFloat(style.minHeight);
        const height = Number.parseFloat(style.height);
        expect(Math.max(minHeight || 0, height || 0)).toBeGreaterThanOrEqual(44);
    });
});
