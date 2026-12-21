import { describe, expect, it } from 'vitest';
import { wbDark } from './constitution';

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

describe('constitution contrast', () => {
    it('keeps text at least 4.5:1 and large/icon colors at least 3:1', () => {
        expect(contrast(wbDark.text, wbDark.canvas)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(wbDark.text, wbDark.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(wbDark.textSecondary, wbDark.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(wbDark.textTertiary, wbDark.canvas)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(wbDark.textTertiary, wbDark.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(wbDark.accentContrast, wbDark.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(wbDark.success, wbDark.surface)).toBeGreaterThanOrEqual(3);
        expect(contrast(wbDark.error, wbDark.surface)).toBeGreaterThanOrEqual(3);
        expect(contrast(wbDark.accent, wbDark.canvas)).toBeGreaterThanOrEqual(3);
        expect(contrast(wbDark.borderStrong, wbDark.canvas)).toBeGreaterThanOrEqual(3);
    });
});
