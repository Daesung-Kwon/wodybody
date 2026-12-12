import { describe, expect, it } from 'vitest';
import { crossfitDarkTheme, crossfitTheme } from './theme';
import { motionMs } from '@burnfat/theme/tokens';

describe('design constitution tokens', () => {
    it('defaults WodyBody dark surfaces to the v1.3 canvas', () => {
        const dark = crossfitDarkTheme.palette;
        expect(dark.mode).toBe('dark');
        expect(dark.background.default.toLowerCase()).toBe('#000000');
        expect(dark.background.paper.toLowerCase()).toBe('#1c1c1e');
        expect(dark.background.elevated.toLowerCase()).toBe('#2c2c2e');
        expect(dark.text.primary.toLowerCase()).toBe('#f5f5f7');
        expect(dark.text.secondary.toLowerCase()).toBe('#aeaeb2');
        expect(dark.primary.main.toLowerCase()).toBe('#38bdf8');
        expect(dark.primary.contrastText.toLowerCase()).toBe('#000000');
        expect(dark.border.strong.toLowerCase()).toBe('#6e767d');
    });

    it('keeps a compliant light theme', () => {
        const light = crossfitTheme.palette;
        expect(light.mode).toBe('light');
        expect(light.background.default.toLowerCase()).toBe('#ffffff');
        expect(light.background.paper.toLowerCase()).toBe('#f7f9f9');
        expect(light.text.primary.toLowerCase()).toBe('#0f1419');
        expect(light.text.secondary.toLowerCase()).toBe('#536471');
        expect(light.primary.main.toLowerCase()).toBe('#0369a1');
    });

    it('caps entry motion at 250ms fade', () => {
        expect(motionMs.enter).toBeLessThanOrEqual(250);
        expect(motionMs.exit).toBeLessThanOrEqual(250);
        expect(motionMs.enter).toBe(200);
        expect(motionMs.exit).toBe(150);
    });
});
