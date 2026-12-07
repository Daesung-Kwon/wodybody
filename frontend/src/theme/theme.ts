import { createTheme, type Theme } from '@mui/material/styles';
import { appComponents } from '@burnfat/theme/components';
import { appTypography, canvas, ink, line, signal, wodyAccent } from '@burnfat/theme/tokens';

type Appearance = 'light' | 'dark';

function buildTheme(mode: Appearance): Theme {
  const accent = wodyAccent[mode];
  const surface = canvas[mode];
  return createTheme({
    palette: {
      mode,
      primary: accent,
      secondary: {
        main: mode === 'dark' ? '#94a3b8' : '#475569',
        light: '#cbd5e1',
        dark: '#1e293b',
        contrastText: mode === 'dark' ? '#0f172a' : '#ffffff',
      },
      success: { ...signal.success, contrastText: mode === 'dark' ? '#052e16' : '#ffffff' },
      warning: { ...signal.warning, contrastText: mode === 'dark' ? '#1c1003' : '#ffffff' },
      error: { ...signal.error, contrastText: '#ffffff' },
      background: {
        default: surface.default,
        paper: surface.paper,
      },
      text: ink[mode],
      divider: line[mode],
    },
    typography: appTypography,
    shape: { borderRadius: 12 },
    spacing: 8,
    components: appComponents(mode),
  });
}

/** 라이트 테마. 이름은 기존 import 경로를 유지한다. */
export const crossfitTheme = buildTheme('light');

/** 다크 테마. 토글은 기존 localStorage 키 `crossfit-theme` 를 그대로 쓴다. */
export const crossfitDarkTheme = buildTheme('dark');
