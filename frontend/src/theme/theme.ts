import { createTheme, type Theme } from '@mui/material/styles';
import { appComponents } from '@burnfat/theme/components';
import {
  appTypography,
  borderStrong,
  canvas,
  ink,
  line,
  motionTransitions,
  signalFor,
  wodyAccent,
} from '@burnfat/theme/tokens';

type Appearance = 'light' | 'dark';

function buildTheme(mode: Appearance): Theme {
  const accent = wodyAccent[mode];
  const surface = canvas[mode];
  const semantic = signalFor(mode);
  return createTheme({
    palette: {
      mode,
      primary: accent,
      secondary: {
        main: ink[mode].secondary,
        light: ink[mode].muted,
        dark: ink[mode].primary,
        contrastText: mode === 'dark' ? '#000000' : '#FFFFFF',
      },
      success: semantic.success,
      warning: semantic.warning,
      error: semantic.error,
      info: accent,
      background: {
        default: surface.default,
        paper: surface.paper,
        elevated: surface.elevated,
      },
      text: ink[mode],
      divider: line[mode],
      border: {
        subtle: line[mode],
        strong: borderStrong[mode],
      },
    },
    typography: appTypography,
    shape: { borderRadius: 12 },
    spacing: 8,
    transitions: motionTransitions,
    components: appComponents(mode),
  });
}

/** Light theme. Import path stays the same. */
export const crossfitTheme = buildTheme('light');

/** Dark theme. Default appearance. Toggle still uses localStorage `crossfit-theme`. */
export const crossfitDarkTheme = buildTheme('dark');
