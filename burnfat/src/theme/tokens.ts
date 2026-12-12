/**
 * Shared visual tokens for WodyBody and BurnFat.
 * Design Constitution v1.3 — ⑥ light/dark monochrome tokens.
 * Components must consume these tokens (or the MUI palette mapped from them).
 */

declare module '@mui/material/styles' {
  interface TypeBackground {
    elevated: string;
  }
  interface TypeText {
    muted: string;
  }
  interface Palette {
    border: {
      subtle: string;
      strong: string;
    };
  }
  interface PaletteOptions {
    border?: {
      subtle: string;
      strong: string;
    };
  }
}

export const fontStack = [
  '-apple-system',
  'BlinkMacSystemFont',
  '"SF Pro Text"',
  '"Apple SD Gothic Neo"',
  '"Noto Sans KR"',
  '"Segoe UI"',
  'Roboto',
  'sans-serif',
].join(',');

/** bg.canvas / bg.surface / bg.elevated */
export const canvas = {
  light: { default: '#FFFFFF', paper: '#F7F9F9', elevated: '#FFFFFF' },
  dark: { default: '#000000', paper: '#1C1C1E', elevated: '#2C2C2E' },
} as const;

/** text.primary / text.secondary / text.disabled / text.muted */
export const ink = {
  light: { primary: '#0F1419', secondary: '#536471', disabled: '#A8B0B6', muted: '#5B6B78' },
  dark: { primary: '#F5F5F7', secondary: '#AEAEB2', disabled: '#636366', muted: '#8B98A5' },
} as const;

/** border.subtle — hairline, not a 3:1 information edge */
export const line = {
  light: 'rgba(0, 0, 0, 0.08)',
  dark: 'rgba(255, 255, 255, 0.12)',
} as const;

/** border.strong — input and selection edges (non-text ≥ 3:1) */
export const borderStrong = {
  light: '#868E96',
  dark: '#6E767D',
} as const;

/**
 * WodyBody point color.
 * Dark fill `#38BDF8` + black label is 9.80:1.
 * Light `#0369A1` + white label is 5.93:1. `#0EA5E9` is not used for text or white-label fills.
 */
export const wodyAccent = {
  light: { main: '#0369A1', light: '#0369A1', dark: '#075985', contrastText: '#FFFFFF' },
  dark: { main: '#38BDF8', light: '#7DD3FC', dark: '#0284C7', contrastText: '#000000' },
} as const;

/**
 * BurnFat green. Same screen must not use this as a second primary action next to WodyBody blue.
 * Dark label on `#4ADE80` is black (12.05:1).
 */
export const burnfatAccent = {
  light: { main: '#15803D', light: '#4ADE80', dark: '#166534', contrastText: '#FFFFFF' },
  dark: { main: '#4ADE80', light: '#86EFAC', dark: '#15803D', contrastText: '#000000' },
} as const;

/** Status colors. Dark uses the light ramp so text stays ≥ 4.5:1 on near-black. */
export const signal = {
  success: { main: '#15803D', light: '#4ADE80', dark: '#166534' },
  warning: { main: '#B45309', light: '#FBBF24', dark: '#92400E' },
  error: { main: '#DC2626', light: '#F87171', dark: '#991B1B' },
} as const;

export function signalFor(mode: 'light' | 'dark') {
  if (mode === 'dark') {
    return {
      success: { main: '#4ADE80', light: '#86EFAC', dark: '#15803D', contrastText: '#000000' },
      warning: { main: '#FBBF24', light: '#FDE68A', dark: '#B45309', contrastText: '#000000' },
      error: { main: '#F87171', light: '#FCA5A5', dark: '#DC2626', contrastText: '#000000' },
    };
  }
  return {
    success: { main: '#15803D', light: '#4ADE80', dark: '#166534', contrastText: '#FFFFFF' },
    warning: { main: '#B45309', light: '#FBBF24', dark: '#92400E', contrastText: '#FFFFFF' },
    error: { main: '#DC2626', light: '#F87171', dark: '#991B1B', contrastText: '#FFFFFF' },
  };
}

export const radius = {
  control: 12,
  card: 16,
  sheet: 20,
} as const;

/** Cards have no shadow. Floating layers use a 1px border, not a drop shadow. */
export const shadow = {
  card: 'none',
  sheet: 'none',
} as const;

/** Press feedback. 100ms, ease-out. No hover translation. */
export const press = {
  transform: 'scale(0.98)',
  duration: '100ms',
} as const;

/** Sheet/dialog open 200ms, close 150ms, ease-out. Hard cap 250ms. */
export const motionMs = {
  enter: 200,
  exit: 150,
  easing: 'cubic-bezier(0, 0, 0.2, 1)',
} as const;

export const motionTransitions = {
  duration: {
    shortest: 80,
    shorter: 100,
    short: 150,
    standard: 150,
    complex: 200,
    enteringScreen: motionMs.enter,
    leavingScreen: motionMs.exit,
  },
  easing: {
    easeInOut: motionMs.easing,
    easeOut: motionMs.easing,
    easeIn: motionMs.easing,
    sharp: motionMs.easing,
  },
};

export const appTypography = {
  fontFamily: fontStack,
  h1: { fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.02em' },
  h2: { fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.02em' },
  h3: { fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' },
  h4: { fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.3, letterSpacing: '-0.016em' },
  h5: { fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.3, letterSpacing: '-0.016em' },
  h6: { fontSize: '1.0625rem', fontWeight: 600, lineHeight: 1.35, letterSpacing: '-0.011em' },
  subtitle1: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4, letterSpacing: '-0.011em' },
  body1: { fontSize: '1rem', lineHeight: 1.5, letterSpacing: '-0.011em' },
  body2: { fontSize: '0.9375rem', lineHeight: 1.5, letterSpacing: '-0.006em' },
  button: { fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.2, letterSpacing: '-0.01em', textTransform: 'none' as const },
  caption: { fontSize: '0.8125rem', lineHeight: 1.4, letterSpacing: '0' },
  overline: { fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.4, letterSpacing: '0.04em' },
};
