import { useEffect, useState, type ReactNode } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { burnfatLightTheme, burnfatTheme } from './theme';

const THEME_KEY = 'crossfit-theme';

export function readAppearance(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY) ?? localStorage.getItem('burnfat-theme');
    if (saved === 'light') return 'light';
  } catch {
    /* private mode */
  }
  return 'dark';
}

/**
 * Dark by default. A stored `light` preference (WodyBody toggle or burnfat-theme) is kept.
 */
export default function BurnfatThemeRoot({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'light' | 'dark'>(readAppearance);

  useEffect(() => {
    const sync = () => setMode(readAppearance());
    window.addEventListener('storage', sync);
    window.addEventListener('wodybody-theme', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('wodybody-theme', sync);
    };
  }, []);

  useEffect(() => {
    const background = mode === 'dark' ? '#000000' : '#FFFFFF';
    document.documentElement.style.backgroundColor = background;
    document.body.style.backgroundColor = background;
    document.documentElement.style.colorScheme = mode;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', background);
  }, [mode]);

  return (
    <ThemeProvider theme={mode === 'dark' ? burnfatTheme : burnfatLightTheme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
