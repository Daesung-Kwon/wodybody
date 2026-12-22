import { render, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from './App';
import { ThemeProvider } from './theme/ThemeProvider';

test('renders public landing with login link', async () => {
    localStorage.setItem('wb-lang', 'ko');
    render(
        <ThemeProvider>
            <App />
        </ThemeProvider>,
    );
    await waitFor(() => {
        expect(screen.getByRole('link', { name: '로그인' })).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: '오늘의 WOD' })).toBeInTheDocument();
});

test('redirects /host to /host/new', async () => {
    localStorage.setItem('wb-lang', 'ko');
    window.history.pushState({}, '', '/host');
    render(
        <ThemeProvider>
            <App />
        </ThemeProvider>,
    );
    await waitFor(() => {
        expect(screen.getByText('방 만들기')).toBeInTheDocument();
    });
});
