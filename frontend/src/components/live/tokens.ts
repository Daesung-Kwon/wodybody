import { fontStack } from '@burnfat/theme/tokens';

/**
 * 라이브 WOD 다크 토큰. 디자인 헌법 v1.3 ⑥-6.2 · ⑦.
 * 컴포넌트는 이 파일의 이름만 쓰고 HEX를 직접 쓰지 않는다.
 */
export const liveFont = fontStack;

export const tokens = {
    bg: {
        canvas: '#000000',
        surface: '#1C1C1E',
        elevated: '#2C2C2E',
    },
    border: {
        subtleCanvas: '#1F1F1F',
        subtle: '#373739',
        subtleElevated: '#454547',
        strong: '#6E767D',
    },
    text: {
        primary: '#F5F5F7',
        secondary: '#AEAEB2',
        muted: '#8B98A5',
        disabled: '#636366',
    },
    action: '#38BDF8',
    actionLabel: '#000000',
    live: '#FF5A63',
    warning: '#FBBF24',
    error: '#F87171',
    /** 시트 뒤 스크림 1겹. 검정 45%. 면이 아니라 가림막이라 토큰 면과 구분한다. */
    scrim: 'rgba(0, 0, 0, 0.45)',
} as const;

/** ⑩ WodyBody · 라이브 WOD. 상한 250ms. easing은 ease-out. */
export const motion = {
    pressMs: 90,
    stateMs: 120,
    screenEnterMs: 180,
    screenExitMs: 150,
    sheetEnterMs: 200,
    sheetExitMs: 150,
    fullscreenEnterMs: 200,
    fullscreenExitMs: 150,
    maxMs: 250,
    easing: 'cubic-bezier(0, 0, 0.2, 1)',
} as const;

export const radius = {
    card: 16,
    control: 12,
    sheet: 20,
    pill: 999,
} as const;

export const space = {
    s4: 4,
    s8: 8,
    s12: 12,
    s16: 16,
    s24: 24,
    s32: 32,
    s48: 48,
} as const;
