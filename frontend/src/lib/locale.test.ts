import { beforeEach, describe, expect, it } from 'vitest';
import { detectBrowserLang, persistLang, readStoredLang, resolveInitialLang, toggleLang } from './locale';

describe('KO/EN toggle persistence', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('falls back to Korean when the browser language is unknown', () => {
        expect(detectBrowserLang('fr-FR')).toBe('ko');
        expect(detectBrowserLang('en-US')).toBe('en');
        expect(detectBrowserLang('ko-KR')).toBe('ko');
    });

    it('persists the selected language and toggles KO/EN', () => {
        persistLang('en');
        expect(readStoredLang()).toBe('en');
        expect(resolveInitialLang()).toBe('en');
        expect(toggleLang('en')).toBe('ko');
        persistLang('ko');
        expect(readStoredLang()).toBe('ko');
    });

    it('uses English nav and swap status copy', async () => {
        const { TODAY_COPY } = await import('./todayCopy');
        expect(TODAY_COPY.en.nav.today).toBe('Today');
        expect(TODAY_COPY.en.nav.history).toBe('History');
        expect(TODAY_COPY.en.nav.library).toBe('Library');
        expect(TODAY_COPY.en.nav.preferences).toBe('Settings');
        expect(TODAY_COPY.en.swappedStatus('Squat Jump', 'Air Squat')).toBe('Swapped Squat Jump to Air Squat.');
    });
});
