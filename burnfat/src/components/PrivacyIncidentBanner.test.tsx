import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it } from 'vitest';
import { burnfatTheme } from '../theme/theme';
import PrivacyIncidentBanner, {
  PRIVACY_BANNER_COLORS,
  PRIVACY_BANNER_COPY,
} from './PrivacyIncidentBanner';

function renderBanner() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <ThemeProvider theme={burnfatTheme}>
        <Routes>
          <Route path="/" element={<PrivacyIncidentBanner />} />
          <Route path="/notice/privacy" element={<div>privacy-notice-page</div>} />
          <Route path="/burnfat/notice/privacy" element={<div>privacy-notice-page</div>} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

function relativeLuminance(hex: string): number {
  const raw = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => {
    const value = Number.parseInt(raw.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

describe('PrivacyIncidentBanner', () => {
  it('states verified exposure dates in plain Korean without the slash shorthand', () => {
    renderBanner();

    const note = screen.getByRole('note');
    expect(note).toHaveTextContent('개인정보 노출 가능성 안내');
    expect(note).toHaveTextContent('인바디 사진과 닉네임');
    expect(note).toHaveTextContent('2026년 2월 23일');
    expect(note).toHaveTextContent('2026년 10월 6일');
    expect(note).toHaveTextContent('2026년 10월 8일');
    expect(note).toHaveTextContent('접근을 좁히기 전까지');
    expect(note).toHaveTextContent('저장소 권한 설정');
    expect(note).toHaveTextContent('확인된 제3자 접근은 없습니다');
    expect(note.textContent).not.toMatch(/2026-10-06\/08/);
    expect(note.textContent).not.toMatch(/[·→↗]/);
    expect(PRIVACY_BANNER_COPY.body).toContain('2026년 10월 6일 및 2026년 10월 8일');
  });

  it('keeps Korean wrapping, 44px touch target, and allowed font weights', () => {
    renderBanner();

    const note = screen.getByRole('note');
    const title = screen.getByText('개인정보 노출 가능성 안내');
    const body = screen.getByText(/인바디 사진과 닉네임/);
    const button = screen.getByRole('button', { name: '안내 전문 보기' });

    expect(note).toHaveStyle({ wordBreak: 'keep-all' });
    expect(title).toHaveStyle({ fontWeight: '600', wordBreak: 'keep-all' });
    expect(body).toHaveStyle({ fontWeight: '400', wordBreak: 'keep-all' });
    expect(button).toHaveStyle({ minHeight: '44px', fontWeight: '600' });
    const backdrop = getComputedStyle(note).backdropFilter;
    expect(backdrop === undefined || backdrop === '' || backdrop === 'none').toBe(true);
    expect(note.getAttribute('style') ?? '').not.toMatch(/blur/i);
    expect(note.textContent).not.toMatch(/[·→↗]/);
  });

  it('meets WCAG contrast for banner text, button label, and border', () => {
    const { fill, title, body, accent } = PRIVACY_BANNER_COLORS;

    expect(contrastRatio(title, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(body, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(accent, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(accent, fill)).toBeGreaterThanOrEqual(3);
  });

  it('opens the existing privacy notice route', () => {
    renderBanner();

    fireEvent.click(screen.getByRole('button', { name: '안내 전문 보기' }));
    expect(screen.getByText('privacy-notice-page')).toBeInTheDocument();
  });
});
