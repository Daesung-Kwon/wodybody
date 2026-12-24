import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { wbDark } from '../../theme/constitution';
import { TODAY_COPY } from '../../lib/todayCopy';
import type { TrackId } from '../../lib/catalogTypes';
import TrackSegment from './TrackSegment';

function channel(value: number): number {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
    const raw = hex.replace('#', '');
    const r = channel(parseInt(raw.slice(0, 2), 16));
    const g = channel(parseInt(raw.slice(2, 4), 16));
    const b = channel(parseInt(raw.slice(4, 6), 16));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
    const l1 = luminance(a);
    const l2 = luminance(b);
    const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
    return (hi + 0.05) / (lo + 0.05);
}

function rgbToHex(color: string): string {
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!match) return color.toUpperCase();
    return `#${[match[1], match[2], match[3]]
        .map((part) => Number(part).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()}`;
}

function isTransparent(color: string): boolean {
    return color === 'transparent' || color === 'rgba(0, 0, 0, 0)';
}

/** jsdom often leaves unused border-* longhands as empty strings instead of 0px/none. */
function hasNoVisibleBorder(width: string, style: string): boolean {
    return width === '' || width === '0px' || style === '' || style === 'none';
}

function renderSegment(track: TrackId = 'bodyweight', lang: 'ko' | 'en' = 'ko') {
    const onChange = vi.fn();
    render(
        <ThemeProvider>
            <TrackSegment track={track} copy={TODAY_COPY[lang]} onChange={onChange} />
        </ThemeProvider>,
    );
    return { onChange };
}

function Harness({ lang }: { lang: 'ko' | 'en' }) {
    const [track, setTrack] = useState<TrackId>('bodyweight');
    return <TrackSegment track={track} copy={TODAY_COPY[lang]} onChange={setTrack} />;
}

describe('TrackSegment Option A underline tabs', () => {
    it('keeps WCAG AA contrast for active and inactive labels on black', () => {
        expect(wbDark.canvas).toBe('#000000');
        expect(contrast('#F5F5F7', '#000000')).toBeGreaterThanOrEqual(4.5);
        expect(contrast('#8B98A5', '#000000')).toBeGreaterThanOrEqual(4.5);
    });

    it('renders a 48px underline tablist without the boxed segmented chrome', () => {
        renderSegment();
        const tablist = screen.getByRole('tablist');
        const listStyle = getComputedStyle(tablist);

        expect(listStyle.height).toBe('48px');
        expect(listStyle.minHeight).toBe('48px');
        expect(hasNoVisibleBorder(listStyle.borderTopWidth, listStyle.borderTopStyle)).toBe(true);
        expect(hasNoVisibleBorder(listStyle.borderLeftWidth, listStyle.borderLeftStyle)).toBe(true);
        expect(hasNoVisibleBorder(listStyle.borderRightWidth, listStyle.borderRightStyle)).toBe(true);
        expect(rgbToHex(listStyle.borderBottomColor)).toBe('#2C2C2E');
        expect(listStyle.borderBottomWidth).toBe('1px');
        expect(listStyle.borderRadius === '0' || listStyle.borderRadius === '0px').toBe(true);
        expect(isTransparent(listStyle.backgroundColor)).toBe(true);

        for (const tab of screen.getAllByRole('tab')) {
            const tabStyle = getComputedStyle(tab);
            expect(tabStyle.height).toBe('48px');
            expect(tabStyle.minHeight).toBe('48px');
            expect(hasNoVisibleBorder(tabStyle.borderLeftWidth, tabStyle.borderLeftStyle)).toBe(true);
            expect(isTransparent(tabStyle.backgroundColor)).toBe(true);
        }
    });

    it('marks the active Korean tab with aria-selected, #F5F5F7 bold text, and a 44×3 underline', () => {
        renderSegment('bodyweight', 'ko');
        const active = screen.getByRole('tab', { name: '맨몸' });
        const inactiveStarter = screen.getByRole('tab', { name: '입문' });
        const inactiveDumbbell = screen.getByRole('tab', { name: '덤벨' });

        expect(active).toHaveAttribute('aria-selected', 'true');
        expect(inactiveStarter).toHaveAttribute('aria-selected', 'false');
        expect(inactiveDumbbell).toHaveAttribute('aria-selected', 'false');

        expect(rgbToHex(getComputedStyle(active).color)).toBe('#F5F5F7');
        expect(getComputedStyle(active).fontWeight === '700' || getComputedStyle(active).fontWeight === 'bold').toBe(
            true,
        );
        expect(rgbToHex(getComputedStyle(inactiveStarter).color)).toBe('#8B98A5');
        expect(rgbToHex(getComputedStyle(inactiveDumbbell).color)).toBe('#8B98A5');
        expect(Number(getComputedStyle(inactiveStarter).fontWeight)).toBe(400);
        expect(Number(getComputedStyle(inactiveDumbbell).fontWeight)).toBe(400);

        const indicator = active.querySelector('[data-track-indicator]');
        expect(indicator).not.toBeNull();
        const indicatorStyle = getComputedStyle(indicator as Element);
        expect(indicatorStyle.width).toBe('44px');
        expect(indicatorStyle.height).toBe('3px');
        expect(rgbToHex(indicatorStyle.backgroundColor)).toBe('#F5F5F7');
        expect(inactiveStarter.querySelector('[data-track-indicator]')).toBeNull();
        expect(inactiveDumbbell.querySelector('[data-track-indicator]')).toBeNull();
    });

    it('uses the same underline treatment for English track labels', () => {
        renderSegment('starter', 'en');
        const active = screen.getByRole('tab', { name: 'Starter' });
        const inactive = screen.getByRole('tab', { name: 'Bodyweight' });

        expect(active).toHaveAttribute('aria-selected', 'true');
        expect(inactive).toHaveAttribute('aria-selected', 'false');
        expect(rgbToHex(getComputedStyle(active).color)).toBe('#F5F5F7');
        expect(rgbToHex(getComputedStyle(inactive).color)).toBe('#8B98A5');
        expect(active.querySelector('[data-track-indicator]')).not.toBeNull();
        expect(screen.getByRole('tab', { name: 'Dumbbell' })).toHaveAttribute('aria-selected', 'false');
    });

    it('switches tracks on click without dropping tab roles', () => {
        const { onChange } = renderSegment('bodyweight', 'ko');
        fireEvent.click(screen.getByRole('tab', { name: '입문' }));
        expect(onChange).toHaveBeenCalledWith('starter');
        fireEvent.click(screen.getByRole('tab', { name: '덤벨' }));
        expect(onChange).toHaveBeenCalledWith('dumbbell');
    });

    it('moves aria-selected and the underline when the selected track changes', () => {
        render(
            <ThemeProvider>
                <Harness lang="ko" />
            </ThemeProvider>,
        );

        fireEvent.click(screen.getByRole('tab', { name: '입문' }));
        expect(screen.getByRole('tab', { name: '입문' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tab', { name: '맨몸' })).toHaveAttribute('aria-selected', 'false');
        expect(screen.getByRole('tab', { name: '입문' }).querySelector('[data-track-indicator]')).not.toBeNull();
        expect(screen.getByRole('tab', { name: '맨몸' }).querySelector('[data-track-indicator]')).toBeNull();

        fireEvent.click(screen.getByRole('tab', { name: '덤벨' }));
        expect(screen.getByRole('tab', { name: '덤벨' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tab', { name: '덤벨' }).querySelector('[data-track-indicator]')).not.toBeNull();
    });
});
