import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { ThemeProvider as MuiThemeProvider, CssBaseline } from '@mui/material';
import { crossfitTheme, crossfitDarkTheme } from './theme';
import { tokensFor } from './constitution';

interface ThemeContextType {
    isDarkMode: boolean;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
    children: ReactNode;
}

function applyCssVars(mode: 'light' | 'dark'): void {
    const t = tokensFor(mode);
    const root = document.documentElement;
    root.style.setProperty('--wb-canvas', t.canvas);
    root.style.setProperty('--wb-surface', t.surface);
    root.style.setProperty('--wb-elevated', t.elevated);
    root.style.setProperty('--wb-text', t.text);
    root.style.setProperty('--wb-text-secondary', t.textSecondary);
    root.style.setProperty('--wb-text-tertiary', t.textTertiary);
    root.style.setProperty('--wb-border-strong', t.borderStrong);
    root.style.setProperty('--wb-border-subtle', t.borderSubtle);
    root.style.setProperty('--wb-accent', t.accent);
    root.style.setProperty('--wb-accent-contrast', t.accentContrast);
    root.style.setProperty('--wb-success', t.success);
    root.style.setProperty('--wb-error', t.error);
    root.style.setProperty('--wb-scrim', t.scrim);
    root.style.setProperty('--wb-modal-surface', t.modalSurface);
    root.style.setProperty('--wb-modal-border', t.modalBorder);
    root.style.setProperty('--wb-modal-scrim', t.modalScrim);
    root.style.setProperty('--wb-motion-bg', t.motionBg);
    root.style.setProperty('--wb-motion-stroke', t.motionStroke);
    root.style.setProperty('--wb-studio-bg', t.studioBg);
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
    const [isDarkMode, setIsDarkMode] = useState(() => {
        const savedTheme = localStorage.getItem('crossfit-theme');
        if (savedTheme === 'light') return false;
        return true;
    });

    useEffect(() => {
        const mode = isDarkMode ? 'dark' : 'light';
        const background = tokensFor(mode).canvas;
        document.documentElement.style.backgroundColor = background;
        document.body.style.backgroundColor = background;
        document.documentElement.style.colorScheme = mode;
        applyCssVars(mode);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', background);
    }, [isDarkMode]);

    const toggleTheme = () => {
        const newTheme = !isDarkMode;
        setIsDarkMode(newTheme);
        localStorage.setItem('crossfit-theme', newTheme ? 'dark' : 'light');
    };

    const currentTheme = isDarkMode ? crossfitDarkTheme : crossfitTheme;

    return (
        <ThemeContext.Provider value={{ isDarkMode, toggleTheme }}>
            <MuiThemeProvider theme={currentTheme}>
                <CssBaseline />
                {children}
            </MuiThemeProvider>
        </ThemeContext.Provider>
    );
};

export const useTheme = (): ThemeContextType => {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
