import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it } from 'vitest';
import { burnfatTheme } from '../theme/theme';
import HomePage from '../pages/HomePage';
import UpdateNoticeDialog from './UpdateNoticeDialog';

function renderDialog() {
  return render(
    <ThemeProvider theme={burnfatTheme}>
      <UpdateNoticeDialog />
    </ThemeProvider>,
  );
}

describe('April 2026 update notice', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('does not auto-open on a fresh visit', () => {
    renderDialog();
    expect(screen.queryByText('2026년 4월')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '확인' })).not.toBeInTheDocument();
  });

  it('does not auto-open when the stored dismissal is from another day', () => {
    localStorage.setItem(
      'bf_update_notice_dismissed',
      JSON.stringify({ version: '2026-04-23-v2', date: '2026-04-01' }),
    );
    renderDialog();
    expect(screen.queryByText('2026년 4월')).not.toBeInTheDocument();
    expect(screen.queryByText('무엇이')).not.toBeInTheDocument();
  });

  it('leaves the landing privacy notice in place', () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={burnfatTheme}>
          <HomePage />
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /Burn\s*Fat/ })).toBeInTheDocument();
    expect(screen.getByText(/2026년 2월 23일/)).toBeInTheDocument();
    expect(screen.getByText(/2026년 10월 6일/)).toBeInTheDocument();
    expect(screen.getByText(/2026년 10월 8일/)).toBeInTheDocument();
    expect(screen.queryByText(/2026-10-06\/08/)).not.toBeInTheDocument();
    expect(screen.queryByText('2026년 4월')).not.toBeInTheDocument();
  });
});
