/** KO/EN 선택. 첫 방문은 브라우저 언어, 그 외는 한국어. */

export type Lang = 'ko' | 'en';

export const LANG_STORAGE_KEY = 'wb-lang';

export function isLang(value: unknown): value is Lang {
    return value === 'ko' || value === 'en';
}

export function detectBrowserLang(language = typeof navigator === 'undefined' ? '' : navigator.language): Lang {
    const lower = language.toLowerCase();
    if (lower.startsWith('en')) return 'en';
    if (lower.startsWith('ko')) return 'ko';
    return 'ko';
}

export function readStoredLang(): Lang | null {
    try {
        const raw = localStorage.getItem(LANG_STORAGE_KEY);
        return isLang(raw) ? raw : null;
    } catch {
        return null;
    }
}

export function resolveInitialLang(): Lang {
    return readStoredLang() ?? detectBrowserLang();
}

export function persistLang(lang: Lang): void {
    try {
        localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
        /* ignore quota */
    }
}

export function toggleLang(lang: Lang): Lang {
    return lang === 'ko' ? 'en' : 'ko';
}
