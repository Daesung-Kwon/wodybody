import type { Components, Theme } from '@mui/material/styles';
import { borderStrong, canvas, ink, line, press, radius } from './tokens';
import { ConstitutionFade } from './motion';

/**
 * MUI overrides shared by WodyBody and BurnFat.
 * Every surface is opaque. No backdrop blur, no card shadow, no translucent bars.
 * Touch target minimum is 48px (Android 48dp, and above iOS 44pt / web 44px).
 */
export function appComponents(mode: 'light' | 'dark'): Components<Theme> {
  const dark = mode === 'dark';
  const hairline = dark ? line.dark : line.light;
  const strong = dark ? borderStrong.dark : borderStrong.light;
  const canvasColor = dark ? canvas.dark.default : canvas.light.default;
  const elevated = dark ? canvas.dark.elevated : canvas.light.elevated;
  const textPrimary = dark ? ink.dark.primary : ink.light.primary;
  const textDisabled = dark ? ink.dark.disabled : ink.light.disabled;

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          textRendering: 'optimizeLegibility',
          backgroundColor: canvasColor,
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0ms !important',
            scrollBehavior: 'auto !important',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: radius.control,
          textTransform: 'none',
          fontWeight: 600,
          minHeight: 48,
          padding: '12px 16px',
          boxShadow: 'none',
          transition: `transform ${press.duration} ease-out, background-color ${press.duration} ease-out, color ${press.duration} ease-out`,
          '&:hover': { boxShadow: 'none', transform: 'none' },
          '&:active': { transform: press.transform },
          '&.Mui-disabled': {
            opacity: 1,
            color: textDisabled,
          },
          '@media (prefers-reduced-motion: reduce)': {
            transition: 'none',
            '&:active': { transform: 'none' },
          },
        },
        sizeSmall: {
          minHeight: 48,
          fontSize: '0.9375rem',
          padding: '8px 12px',
        },
        contained: {
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none' },
          '&.Mui-disabled': {
            opacity: 1,
            backgroundColor: textDisabled,
            color: canvasColor,
          },
        },
        outlined: {
          borderColor: strong,
          color: textPrimary,
          '&:hover': {
            borderColor: strong,
            backgroundColor: 'transparent',
            boxShadow: 'none',
          },
          '&.Mui-disabled': {
            opacity: 1,
            borderColor: textDisabled,
            color: textDisabled,
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          minWidth: 48,
          minHeight: 48,
          width: 48,
          height: 48,
        },
        sizeSmall: {
          width: 48,
          height: 48,
          padding: 12,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: radius.card,
          border: '1px solid',
          borderColor: hairline,
          boxShadow: 'none',
          backgroundImage: 'none',
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          boxShadow: 'none',
        },
        rounded: {
          borderRadius: radius.card,
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: {
        root: {
          backgroundColor: canvasColor,
          color: textPrimary,
          boxShadow: 'none',
          borderBottom: `1px solid ${hairline}`,
          backgroundImage: 'none',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: radius.control,
            minHeight: 48,
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.control,
          minHeight: 48,
        },
        notchedOutline: {
          borderColor: strong,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
        },
        label: {
          fontSize: '0.8125rem',
        },
      },
    },
    MuiDialog: {
      defaultProps: {
        slots: { transition: ConstitutionFade },
      },
      styleOverrides: {
        paper: {
          borderRadius: radius.sheet,
          boxShadow: 'none',
          backgroundImage: 'none',
          backgroundColor: elevated,
          border: `1px solid ${hairline}`,
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: elevated,
          backgroundImage: 'none',
          boxShadow: 'none',
          borderRight: `1px solid ${hairline}`,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: { borderColor: hairline },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: radius.control },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderColor: hairline,
          fontSize: '0.9375rem',
          paddingTop: 16,
          paddingBottom: 16,
        },
        head: {
          fontWeight: 600,
          fontSize: '0.8125rem',
        },
      },
    },
  };
}
