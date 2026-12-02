import type { Components, Theme } from '@mui/material/styles';
import { line, press, radius, shadow } from './tokens';

/**
 * MUI component overrides shared by WodyBody and BurnFat.
 * Surfaces stay opaque. Translucency is reserved for bars and modal backdrops.
 */
export function appComponents(mode: 'light' | 'dark'): Components<Theme> {
  const dark = mode === 'dark';
  const hairline = dark ? line.dark : line.light;
  const bar = dark ? 'rgba(28, 28, 30, 0.78)' : 'rgba(255, 255, 255, 0.78)';
  const barSolid = dark ? '#1c1c1e' : '#ffffff';

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          textRendering: 'optimizeLegibility',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: radius.control,
          textTransform: 'none',
          fontWeight: 600,
          minHeight: 44,
          padding: '10px 18px',
          boxShadow: 'none',
          transition: `transform ${press.duration} ease-out, background-color 160ms ease`,
          '&:hover': { boxShadow: 'none' },
          '&:active': { transform: press.transform, opacity: 0.92 },
          '@media (prefers-reduced-motion: reduce)': {
            transition: 'none',
            '&:active': { transform: 'none' },
          },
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
          minWidth: 44,
          minHeight: 44,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: radius.card,
          border: '1px solid',
          borderColor: hairline,
          boxShadow: dark ? 'none' : shadow.card,
          backgroundImage: 'none',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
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
          backgroundColor: bar,
          color: dark ? '#f5f5f7' : '#1d1d1f',
          boxShadow: 'none',
          borderBottom: `1px solid ${hairline}`,
          backdropFilter: 'saturate(180%) blur(20px)',
          WebkitBackdropFilter: 'saturate(180%) blur(20px)',
          '@media (prefers-reduced-transparency: reduce)': {
            backgroundColor: barSolid,
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: radius.control,
            minHeight: 44,
          },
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
      styleOverrides: {
        paper: {
          borderRadius: radius.sheet,
          boxShadow: shadow.sheet,
          backgroundImage: 'none',
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(8px)',
          '@media (prefers-reduced-transparency: reduce)': {
            backdropFilter: 'none',
            backgroundColor: 'rgba(0, 0, 0, 0.62)',
          },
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
  };
}
