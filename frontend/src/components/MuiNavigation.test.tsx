import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import MuiNavigation from './MuiNavigation';

describe('MuiNavigation labels', () => {
    it('uses Korean names for history and library and keeps the route ids', () => {
        const onPageChange = vi.fn();
        render(
            <ThemeProvider>
                <MuiNavigation
                    user={{ id: 1, email: 'review@example.com', name: '리뷰' }}
                    currentPage="today"
                    onPageChange={onPageChange}
                    onLogout={() => undefined}
                    onNotifications={() => undefined}
                    unreadCount={0}
                />
            </ThemeProvider>,
        );

        expect(screen.getByRole('button', { name: '기록' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '라이브러리' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'History' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Library' })).not.toBeInTheDocument();

        screen.getByRole('button', { name: '기록' }).click();
        expect(onPageChange).toHaveBeenCalledWith('history');
        screen.getByRole('button', { name: '라이브러리' }).click();
        expect(onPageChange).toHaveBeenCalledWith('library');
    });
});
