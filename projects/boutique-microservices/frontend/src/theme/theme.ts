import { createTheme } from '@mui/material/styles';
import { colors as c, fonts, radius } from './tokens';

/**
 * MUI theme on the warm-cream editorial system: cream canvas, serif display
 * (weight 400, negative tracking), sans body, coral reserved for primary CTAs.
 * Depth comes from surface contrast, not shadows or hover lifts.
 */
const display = (size: number, lineHeight: number, tracking: number) => ({
  fontFamily: fonts.serif,
  fontWeight: 400,
  fontSize: `${size / 16}rem`,
  lineHeight,
  letterSpacing: `${tracking}px`,
  color: c.ink,
});

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: c.coral, dark: c.coralActive, light: '#dc9a83', contrastText: c.onPrimary },
    secondary: { main: c.ink, dark: '#000000', light: c.bodyStrong, contrastText: c.onDark },
    background: { default: c.canvas, paper: c.canvas },
    text: { primary: c.ink, secondary: c.muted, disabled: c.mutedSoft },
    divider: c.hairline,
    error: { main: c.error },
    warning: { main: c.warning },
    info: { main: c.teal },
    success: { main: c.success },
    action: { disabledBackground: c.hairline, disabled: c.mutedSoft },
  },
  shape: { borderRadius: radius.md },
  shadows: [
    'none',
    '0 1px 3px rgba(20,20,19,0.08)',
    ...Array(23).fill('0 1px 3px rgba(20,20,19,0.08)'),
  ] as any,
  typography: {
    fontFamily: fonts.sans,
    h1: display(64, 1.05, -1.5),
    h2: display(48, 1.1, -1),
    h3: display(36, 1.15, -0.5),
    h4: display(28, 1.2, -0.3),
    h5: { fontFamily: fonts.sans, fontWeight: 500, fontSize: '1.375rem', lineHeight: 1.3, color: c.ink },
    h6: { fontFamily: fonts.sans, fontWeight: 500, fontSize: '1.125rem', lineHeight: 1.4, color: c.ink },
    subtitle1: { fontWeight: 500, fontSize: '1rem', lineHeight: 1.4, color: c.ink },
    subtitle2: { fontWeight: 500, fontSize: '0.875rem', lineHeight: 1.4, color: c.ink },
    body1: { fontSize: '1rem', lineHeight: 1.55, color: c.body },
    body2: { fontSize: '0.875rem', lineHeight: 1.55, color: c.body },
    caption: { fontSize: '0.8125rem', fontWeight: 500, lineHeight: 1.4, color: c.mutedSoft },
    overline: { fontSize: '0.75rem', fontWeight: 500, lineHeight: 1.4, letterSpacing: '1.5px', color: c.muted },
    button: { fontWeight: 500, fontSize: '0.875rem', lineHeight: 1, textTransform: 'none' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: c.canvas, color: c.body },
        'h1, h2, h3, h4': { fontFamily: fonts.serif, fontWeight: 400 },
        code: { fontFamily: fonts.mono },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: radius.md,
          minHeight: 40,
          padding: '12px 20px',
          boxShadow: 'none',
          transition: 'background-color 150ms ease, border-color 150ms ease',
          '&:hover': { boxShadow: 'none' },
        },
        containedPrimary: {
          backgroundColor: c.coral,
          color: c.onPrimary,
          '&:hover, &:active': { backgroundColor: c.coralActive },
        },
        containedSecondary: {
          backgroundColor: c.surfaceDarkElevated,
          color: c.onDark,
          '&:hover, &:active': { backgroundColor: c.surfaceDark },
        },
        outlined: {
          backgroundColor: c.canvas,
          borderColor: c.hairline,
          color: c.ink,
          '&:hover': { backgroundColor: c.canvas, borderColor: c.ink },
        },
        text: { color: c.coral, '&:hover': { backgroundColor: 'transparent', color: c.coralActive } },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { color: c.ink } },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          borderRadius: radius.lg,
          backgroundColor: c.canvas,
          border: `1px solid ${c.hairline}`,
          boxShadow: 'none',
        },
      },
    },
    MuiCardContent: {
      styleOverrides: { root: { padding: 24, '&:last-child': { paddingBottom: 24 } } },
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: radius.lg, backgroundImage: 'none' },
        elevation: { boxShadow: 'none', border: `1px solid ${c.hairline}` },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.md,
          backgroundColor: c.canvas,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: c.hairline },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: c.mutedSoft },
          '&.Mui-focused': { boxShadow: `0 0 0 3px ${c.coral}26` },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: c.coral, borderWidth: 1 },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: { root: { color: c.muted, '&.Mui-focused': { color: c.coralActive } } },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: radius.pill, fontWeight: 500, fontSize: '0.8125rem' },
        filled: { backgroundColor: c.surfaceCard, color: c.ink },
        colorPrimary: { backgroundColor: c.coral, color: c.onPrimary },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          color: c.muted,
          borderRadius: radius.md,
          minHeight: 40,
          '&.Mui-selected': { color: c.ink, backgroundColor: c.surfaceCard },
        },
      },
    },
    MuiTabs: { styleOverrides: { indicator: { display: 'none' } } },
    MuiDivider: { styleOverrides: { root: { borderColor: c.hairline } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: radius.lg } } },
    MuiLink: { styleOverrides: { root: { color: c.coral } } },
    MuiAppBar: {
      styleOverrides: {
        root: { backgroundColor: c.canvas, color: c.ink, boxShadow: 'none', borderBottom: `1px solid ${c.hairline}` },
      },
    },
    MuiToolbar: { styleOverrides: { root: { minHeight: 64 } } },
    MuiTypography: {
      styleOverrides: {
        h1: { marginBottom: '1.5rem' },
        h2: { marginBottom: '1.25rem' },
        h3: { marginBottom: '1rem' },
      },
    },
  },
});

export default theme;
