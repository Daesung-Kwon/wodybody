import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import MuiRegisterPage from './MuiRegisterPage';
import MuiPasswordResetPage from './MuiPasswordResetPage';

describe('auth stepper Korean labels', () => {
    it('keeps register step labels on one line', () => {
        render(
            <ThemeProvider>
                <MuiRegisterPage goLogin={() => undefined} />
            </ThemeProvider>,
        );
        for (const label of ['이메일 인증', '정보 입력', '완료']) {
            const node = screen.getByText(label);
            expect(node).toHaveStyle({ whiteSpace: 'nowrap', wordBreak: 'keep-all' });
        }
    });

    it('keeps reset-password step labels on one line', () => {
        render(
            <ThemeProvider>
                <MuiPasswordResetPage goLogin={() => undefined} />
            </ThemeProvider>,
        );
        for (const label of ['이메일 인증', '인증번호 확인', '비밀번호 재설정']) {
            const node = screen.getAllByText(label).find((el) => el.classList.contains('MuiStepLabel-label'));
            expect(node).toBeTruthy();
            expect(node).toHaveStyle({ whiteSpace: 'nowrap', wordBreak: 'keep-all' });
        }
    });
});
