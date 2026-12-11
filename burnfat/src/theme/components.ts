import type { Components, Theme } from '@mui/material/styles';
import { glass, line, press, radius, shadow } from './tokens';

/**
 * MUI component overrides shared by WodyBody and BurnFat.
 * Surfaces stay opaque. Glass (blur + tint) is reserved for floating layers: app bar, drawer, dialogs.
 */
export function appComponents(mode: 'light' | 'dark'): Components<Theme> {
  const dark = mode === 'dark';
  const hairline = dark ? line.dark : line.light;
  const g = dark ? glass.dark : glass.light;

  const glassSurface = (fill: string) => ({
    backgroundColor: g.solid,
    '@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
      backgroundColor: fill,
      backdropFilter: glass.blur,
      WebkitBackdropFilter: glass.blur,
      '@media (max-width: 599.95px)': {
        backdropFilter: glass.blurMobile,
        WebkitBackdropFilter: glass.blurMobile,
      },
    },
    '@media (prefers-reduced-transparency: reduce)': {
      backgroundColor: g.solid,
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
    '@media (prefers-contrast: more)': {
      backgroundColor: g.solid,
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
  });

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
          ...glassSurface(g.bg),
          color: dark ? '#f5f5f7' : '#1d1d1f',
          boxShadow: 'none',
          borderBottom: `1px solid ${hairline}`,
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
          backgroundImage: 'none',
          ...glassSurface(g.bgStrong),
          border: `1px solid ${g.border}`,
          boxShadow: `${g.shadow}, ${g.highlight}`,
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundImage: 'none',
          ...glassSurface(g.bg),
          borderRight: `1px solid ${g.border}`,
          boxShadow: g.highlight,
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
