import { createTheme } from '@mui/material/styles';
import { appComponents } from './components';
import {
  appTypography,
  borderStrong,
  canvas,
  ink,
  line,
  motionTransitions,
  signalFor,
  wodyAccent,
} from './tokens';

function buildBurnfatTheme(mode: 'light' | 'dark') {
  const surface = canvas[mode];
  // UI 포인트는 WodyBody와 같은 파랑. #4ADE80 은 success(감소율) 전용.
  const accent = wodyAccent[mode];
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

/** BurnFat default is dark (constitution 1-C). */
export const burnfatTheme = buildBurnfatTheme('dark');

/** Light mode stays available when the stored preference is `light`. */
export const burnfatLightTheme = buildBurnfatTheme('light');
