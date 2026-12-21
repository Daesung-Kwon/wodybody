import { createTheme, type Theme } from '@mui/material/styles';
import { appTypography } from '@burnfat/theme/tokens';
import { tokensFor, wbRadius, wbSize } from './constitution';

type Appearance = 'light' | 'dark';

function buildTheme(mode: Appearance): Theme {
    const t = tokensFor(mode);
    return createTheme({
        palette: {
            mode,
            primary: {
                main: t.accent,
                light: t.accent,
                dark: t.accent,
                contrastText: t.accentContrast,
            },
            secondary: {
                main: t.textSecondary,
                light: t.textTertiary,
                dark: t.elevated,
                contrastText: t.text,
            },
            success: { main: t.success, contrastText: t.accentContrast },
            warning: { main: t.accent, contrastText: t.accentContrast },
            error: { main: t.error, contrastText: t.text },
            background: {
                default: t.canvas,
                paper: t.surface,
            },
            text: {
                primary: t.text,
                secondary: t.textSecondary,
                disabled: t.textTertiary,
            },
            divider: t.borderSubtle,
        },
        typography: {
            ...appTypography,
            fontFamily: appTypography.fontFamily,
        },
        shape: { borderRadius: wbRadius.control },
        spacing: 8,
        components: {
            MuiCssBaseline: {
                styleOverrides: {
                    body: {
                        backgroundColor: t.canvas,
                        color: t.text,
                        textRendering: 'optimizeLegibility',
                    },
                },
            },
            MuiButton: {
                styleOverrides: {
                    root: {
                        borderRadius: wbRadius.control,
                        textTransform: 'none',
                        fontWeight: 600,
                        minHeight: wbSize.secondaryButton,
                        boxShadow: 'none',
                        '&:hover': { boxShadow: 'none' },
                    },
                    contained: {
                        boxShadow: 'none',
                        '&:hover': { boxShadow: 'none' },
                    },
                },
            },
            MuiIconButton: {
                styleOverrides: {
                    root: {
                        minWidth: wbSize.touch,
                        minHeight: wbSize.touch,
                    },
                },
            },
            MuiCard: {
                styleOverrides: {
                    root: {
                        borderRadius: wbRadius.card,
                        border: 'none',
                        boxShadow: 'none',
                        backgroundImage: 'none',
                        backgroundColor: t.surface,
                    },
                },
            },
            MuiPaper: {
                styleOverrides: {
                    root: {
                        backgroundImage: 'none',
                        boxShadow: 'none',
                    },
                },
            },
            MuiAppBar: {
                defaultProps: { elevation: 0, color: 'inherit' },
                styleOverrides: {
                    root: {
                        backgroundColor: t.canvas,
                        color: t.text,
                        boxShadow: 'none',
                        backgroundImage: 'none',
                        backdropFilter: 'none',
                    },
                },
            },
            MuiDialog: {
                styleOverrides: {
                    paper: {
                        borderRadius: wbRadius.sheet,
                        boxShadow: 'none',
                        backgroundImage: 'none',
                        backgroundColor: t.elevated,
                        border: `1px solid ${t.borderStrong}`,
                    },
                },
            },
            MuiBackdrop: {
                styleOverrides: {
                    root: {
                        backgroundColor: t.scrim,
                        backdropFilter: 'none',
                    },
                },
            },
            MuiDrawer: {
                styleOverrides: {
                    paper: {
                        backgroundImage: 'none',
                        boxShadow: 'none',
                        backgroundColor: t.elevated,
                    },
                },
            },
        },
    });
}

/** 라이트 테마. 이름은 기존 import 경로를 유지한다. */
export const crossfitTheme = buildTheme('light');

/** 다크 테마. 헌법 v1.4 기본값. 토글 키 `crossfit-theme` 는 유지한다. */
export const crossfitDarkTheme = buildTheme('dark');
