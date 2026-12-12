import { describe, expect, it } from 'vitest';
import { burnfatLightTheme, burnfatTheme } from './theme';
import { readAppearance } from './BurnfatThemeRoot';

describe('BurnFat constitution theme', () => {
    it('uses dark as the default theme', () => {
        expect(burnfatTheme.palette.mode).toBe('dark');
        expect(burnfatTheme.palette.background.default.toLowerCase()).toBe('#000000');
        expect(burnfatTheme.palette.background.paper.toLowerCase()).toBe('#1c1c1e');
        expect(burnfatTheme.palette.primary.main.toLowerCase()).toBe('#38bdf8');
        expect(burnfatTheme.palette.primary.contrastText.toLowerCase()).toBe('#000000');
        expect(burnfatTheme.palette.success.main.toLowerCase()).toBe('#4ade80');
    });

    it('keeps a light theme for a stored light preference', () => {
        expect(burnfatLightTheme.palette.mode).toBe('light');
        expect(burnfatLightTheme.palette.background.default.toLowerCase()).toBe('#ffffff');
        expect(burnfatLightTheme.palette.primary.main.toLowerCase()).toBe('#0369a1');
        expect(burnfatLightTheme.palette.text.secondary.toLowerCase()).toBe('#536471');
        localStorage.setItem('crossfit-theme', 'light');
        expect(readAppearance()).toBe('light');
        localStorage.removeItem('crossfit-theme');
        expect(readAppearance()).toBe('dark');
    });
});
