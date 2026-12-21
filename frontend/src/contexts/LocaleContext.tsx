import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { persistLang, resolveInitialLang, toggleLang, type Lang } from '../lib/locale';
import { TODAY_COPY, type TodayCopy } from '../lib/todayCopy';

interface LocaleContextValue {
    lang: Lang;
    copy: TodayCopy;
    setLang: (lang: Lang) => void;
    toggle: () => void;
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
    const [lang, setLangState] = useState<Lang>(() => resolveInitialLang());

    const setLang = useCallback((next: Lang) => {
        persistLang(next);
        setLangState(next);
    }, []);

    const toggle = useCallback(() => {
        setLangState((prev) => {
            const next = toggleLang(prev);
            persistLang(next);
            return next;
        });
    }, []);

    const value = useMemo(
        () => ({ lang, copy: TODAY_COPY[lang], setLang, toggle }),
        [lang, setLang, toggle],
    );

    return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
    const ctx = useContext(LocaleContext);
    if (!ctx) {
        const lang = resolveInitialLang();
        return {
            lang,
            copy: TODAY_COPY[lang],
            setLang: persistLang,
            toggle: () => undefined,
        };
    }
    return ctx;
}
