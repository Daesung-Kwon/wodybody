/**
 * 디자인 헌법 v1.4 다크 토큰.
 * 컴포넌트는 이 값만 참조하고 HEX를 직접 쓰지 않는다.
 */

export const wbDark = {
    canvas: '#000000',
    surface: '#1C1C1E',
    elevated: '#2C2C2E',
    text: '#F5F5F7',
    textSecondary: '#AEAEB2',
    textTertiary: '#8B98A5',
    borderStrong: '#6E767D',
    borderSubtle: 'rgba(255, 255, 255, 0.12)',
    accent: '#38BDF8',
    accentContrast: '#000000',
    success: '#4ADE80',
    error: '#F87171',
    scrim: 'rgba(0, 0, 0, 0.5)',
    modalSurface: '#1C1C1E',
    modalBorder: '#2F3336',
    modalScrim: 'rgba(0, 0, 0, 0.72)',
    motionBg: '#0F0F11',
    motionStroke: '#E5E5EA',
    studioBg: '#0D1014',
} as const;

export const wbLight = {
    canvas: '#F5F5F7',
    surface: '#FFFFFF',
    elevated: '#FFFFFF',
    text: '#1D1D1F',
    textSecondary: '#6E6E73',
    textTertiary: '#6E6E73',
    borderStrong: '#6E767D',
    borderSubtle: 'rgba(0, 0, 0, 0.08)',
    accent: '#0369A1',
    accentContrast: '#FFFFFF',
    success: '#15803D',
    error: '#DC2626',
    scrim: 'rgba(0, 0, 0, 0.5)',
    modalSurface: '#FFFFFF',
    modalBorder: '#2F3336',
    modalScrim: 'rgba(0, 0, 0, 0.72)',
    motionBg: '#F2F2F7',
    motionStroke: '#1D1D1F',
    studioBg: '#0D1014',
} as const;

export type WbTokens = {
    canvas: string;
    surface: string;
    elevated: string;
    text: string;
    textSecondary: string;
    textTertiary: string;
    borderStrong: string;
    borderSubtle: string;
    accent: string;
    accentContrast: string;
    success: string;
    error: string;
    scrim: string;
    modalSurface: string;
    modalBorder: string;
    modalScrim: string;
    motionBg: string;
    motionStroke: string;
    studioBg: string;
};

export const wbRadius = {
    card: 16,
    control: 12,
    sheet: 20,
} as const;

export const wbSize = {
    primaryButton: 56,
    secondaryButton: 48,
    touch: 48,
    topBar: 56,
    tabBar: 64,
    navRail: 96,
    expandedBreakpoint: 840,
    mediumBreakpoint: 600,
} as const;

export function tokensFor(mode: 'light' | 'dark'): WbTokens {
    return mode === 'dark' ? wbDark : wbLight;
}
