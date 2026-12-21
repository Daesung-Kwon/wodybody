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
});
