import { createTheme } from '@mui/material/styles';
import { appComponents } from './components';
import { appTypography, burnfatAccent, canvas, ink, line, signal } from './tokens';

/**
 * BurnFat 테마. 액센트만 초록이고, 표면·글자·컨트롤은 WodyBody와 같은 토큰이다.
 */
export const burnfatTheme = createTheme({
  palette: {
    mode: 'light',
    primary: burnfatAccent.light,
    secondary: {
      main: '#475569',
      light: '#94a3b8',
      dark: '#1e293b',
      contrastText: '#ffffff',
    },
    success: { ...signal.success, contrastText: '#ffffff' },
    warning: { ...signal.warning, contrastText: '#ffffff' },
    error: { ...signal.error, contrastText: '#ffffff' },
    background: {
      default: canvas.light.default,
      paper: canvas.light.paper,
    },
    text: ink.light,
    divider: line.light,
  },
  typography: appTypography,
  shape: { borderRadius: 12 },
  spacing: 8,
  components: appComponents('light'),
});
