/**
 * Shared visual tokens for WodyBody and BurnFat.
 *
 * 브랜드 액센트는 제품마다 다르고, 표면·글자·모션은 같은 규칙을 쓴다.
 * Contrast figures are against the paired surface (white or near-black).
 */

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

export const canvas = {
  light: { default: '#f5f5f7', paper: '#ffffff', elevated: '#ffffff' },
  dark: { default: '#000000', paper: '#1c1c1e', elevated: '#2c2c2e' },
} as const;

/** Ink on the matching canvas. Secondary on white is about 5.1:1. */
export const ink = {
  light: { primary: '#1d1d1f', secondary: '#6e6e73', disabled: '#aeaeb2' },
  dark: { primary: '#f5f5f7', secondary: '#aeaeb2', disabled: '#636366' },
} as const;

export const line = {
  light: 'rgba(0, 0, 0, 0.08)',
  dark: 'rgba(255, 255, 255, 0.12)',
} as const;

/**
 * WodyBody blue.
 * `#0369a1` with white label text is about 5.9:1.
 * The previous `#0284c7` was about 4.1:1 and failed 16px text.
 */
export const wodyAccent = {
  light: { main: '#0369a1', light: '#0ea5e9', dark: '#075985', contrastText: '#ffffff' },
  dark: { main: '#38bdf8', light: '#7dd3fc', dark: '#0284c7', contrastText: '#000000' },
} as const;

/**
 * BurnFat green.
 * `#15803d` with white is about 5.0:1.
 * `#16a34a` with white is about 3.3:1 and is reserved for large fills, not labels.
 */
export const burnfatAccent = {
  light: { main: '#15803d', light: '#22c55e', dark: '#166534', contrastText: '#ffffff' },
  dark: { main: '#4ade80', light: '#86efac', dark: '#16a34a', contrastText: '#052e16' },
} as const;

/** Semantic colors darkened enough for white or near-black label text. */
export const signal = {
  success: { main: '#15803d', light: '#4ade80', dark: '#166534' },
  warning: { main: '#b45309', light: '#fbbf24', dark: '#92400e' },
  error: { main: '#dc2626', light: '#f87171', dark: '#991b1b' },
} as const;

export const radius = {
  control: 12,
  card: 16,
  sheet: 20,
} as const;

export const shadow = {
  card: '0 1px 2px rgba(0, 0, 0, 0.04)',
  sheet: '0 24px 60px rgba(0, 0, 0, 0.18)',
} as const;

/** Press feedback. Springs stay out of static UI; this is the instant response. */
export const press = {
  transform: 'scale(0.98)',
  duration: '100ms',
} as const;

export const appTypography = {
  fontFamily: fontStack,
  h1: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.022em' },
  h2: { fontSize: '1.875rem', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.022em' },
  h3: { fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' },
  h4: { fontSize: '1.375rem', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.018em' },
  h5: { fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.3, letterSpacing: '-0.016em' },
  h6: { fontSize: '1.0625rem', fontWeight: 600, lineHeight: 1.35, letterSpacing: '-0.011em' },
  subtitle1: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4, letterSpacing: '-0.011em' },
  body1: { fontSize: '1rem', lineHeight: 1.5, letterSpacing: '-0.011em' },
  body2: { fontSize: '0.9375rem', lineHeight: 1.5, letterSpacing: '-0.006em' },
  button: { fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.2, letterSpacing: '-0.01em', textTransform: 'none' as const },
  caption: { fontSize: '0.8125rem', lineHeight: 1.45, letterSpacing: '0' },
  overline: { fontSize: '0.75rem', fontWeight: 600, lineHeight: 1.4, letterSpacing: '0.06em' },
};

/**
 * 떠 있는 층(상단 바·드로어·다이얼로그·타이머) 전용 글래스 토큰이며,
 * 글래스 위 글자는 text.primary만 쓴다.
 */
export const glass = {
  light: {
    bg: 'rgba(255, 255, 255, 0.80)',
    bgStrong: 'rgba(255, 255, 255, 0.95)',
    solid: '#ffffff',
    border: 'rgba(255, 255, 255, 0.60)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.70)',
    shadow: '0 8px 32px rgba(0, 0, 0, 0.12)',
    hairline: 'rgba(0, 0, 0, 0.08)',
  },
  dark: {
    bg: 'rgba(28, 28, 30, 0.80)',
    bgStrong: 'rgba(28, 28, 30, 0.88)',
    solid: '#1c1c1e',
    border: 'rgba(255, 255, 255, 0.14)',
    highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.10)',
    shadow: '0 8px 32px rgba(0, 0, 0, 0.40)',
    hairline: 'rgba(255, 255, 255, 0.12)',
  },
  blur: 'saturate(180%) blur(20px)',
  blurMobile: 'saturate(160%) blur(12px)',
} as const;
