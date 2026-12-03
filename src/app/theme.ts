import { alpha, createTheme } from '@mui/material/styles'
import { viVN } from '@mui/material/locale'

// Colors come from the "EmerAI Theme" variables in Figma (M3 roles, light mode only).

type Tone = { main: string; container: string }

declare module '@mui/material/styles' {
  interface Palette {
    surface: { lowest: string; low: string; container: string; high: string; highest: string }
    container: {
      primary: string
      onPrimary: string
      secondary: string
      onSecondary: string
      tertiary: string
      onTertiary: string
      error: string
      onError: string
    }
    tertiary: Tone
    outline: { main: string; variant: string }
    priority: { p1: Tone; p2: Tone; p3: Tone; p4: Tone }
    status: {
      available: Tone
      dispatched: Tone
      onScene: Tone
      transporting: Tone
      returning: Tone
      offline: Tone
    }
    ai: Tone & { onContainer: string }
    map: { land: string; park: string; water: string; road: string; roadMajor: string }
  }
  interface PaletteOptions {
    surface?: Palette['surface']
    container?: Palette['container']
    tertiary?: Palette['tertiary']
    outline?: Palette['outline']
    priority?: Palette['priority']
    status?: Palette['status']
    ai?: Palette['ai']
    map?: Palette['map']
  }
}

const primary = '#2A5EA8'

export const theme = createTheme(
  {
    palette: {
      primary: { main: primary, contrastText: '#FFFFFF' },
      secondary: { main: '#565F71', contrastText: '#FFFFFF' },
      error: { main: '#BA1A1A', contrastText: '#FFFFFF' },
      warning: { main: '#964A00' },
      success: { main: '#2E6B30' },
      info: { main: primary },
      background: { default: '#F9F9FF', paper: '#FFFFFF' },
      text: { primary: '#191C20', secondary: '#44474E' },
      divider: '#C4C6D0',
      surface: {
        lowest: '#FFFFFF',
        low: '#F3F3FA',
        container: '#EDEDF4',
        high: '#E7E8EE',
        highest: '#E2E2E9',
      },
      container: {
        primary: '#D6E3FF',
        onPrimary: '#001B3E',
        secondary: '#DAE2F9',
        onSecondary: '#131C2B',
        tertiary: '#9EF2E4',
        onTertiary: '#00201C',
        error: '#FFDAD6',
        onError: '#410002',
      },
      tertiary: { main: '#006A60', container: '#9EF2E4' },
      outline: { main: '#74777F', variant: '#C4C6D0' },
      priority: {
        p1: { main: '#B3261E', container: '#FFDAD6' },
        p2: { main: '#964A00', container: '#FFDCC2' },
        p3: { main: '#7A6200', container: '#FFF0B3' },
        p4: { main: '#2E6B30', container: '#D3F5D2' },
      },
      status: {
        // One distinct hue per unit state, the same on the map and in every list.
        available: { main: '#2E7D32', container: '#D7F2D5' },
        dispatched: { main: '#D35400', container: '#FFE3D1' },
        onScene: { main: '#7B1FA2', container: '#F1DCFA' },
        transporting: { main: '#00838F', container: '#CDEFF2' },
        returning: { main: '#546E7A', container: '#DDE5E9' },
        offline: { main: '#5E6068', container: '#E2E2E9' },
      },
      ai: { main: '#6750A4', container: '#EADDFF', onContainer: '#21005D' },
      map: {
        land: '#EEF1EA',
        park: '#D2E8C8',
        water: '#B9D7F0',
        road: '#FFFFFF',
        roadMajor: '#FCE7B2',
      },
    },
    shape: { borderRadius: 4 },
    typography: {
      fontFamily: 'Roboto, system-ui, sans-serif',
      button: { textTransform: 'none', fontWeight: 500, letterSpacing: 0.1 },
      h4: { fontSize: 28, fontWeight: 400, lineHeight: '36px' },
      h5: { fontSize: 24, fontWeight: 400, lineHeight: '32px' },
      h6: { fontSize: 20, fontWeight: 400, lineHeight: '28px' },
      subtitle1: { fontSize: 16, fontWeight: 500, lineHeight: '24px' },
      subtitle2: { fontSize: 14, fontWeight: 500, lineHeight: '20px' },
      body1: { fontSize: 14, lineHeight: '20px' },
      body2: { fontSize: 13, lineHeight: '18px' },
      caption: { fontSize: 12, lineHeight: '16px', letterSpacing: 0.3 },
      overline: { fontSize: 11, lineHeight: '16px', letterSpacing: 0.5, textTransform: 'none' },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 4, minHeight: 36, paddingInline: 16 },
          sizeLarge: { minHeight: 44 },
          sizeSmall: { minHeight: 30, paddingInline: 10 },
        },
      },
      MuiAppBar: { defaultProps: { elevation: 0 } },
      MuiPaper: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: { outlined: { borderColor: '#E2E2E9' } },
      },
      MuiDialog: {
        defaultProps: { slotProps: { paper: { variant: 'elevation', elevation: 6 } } },
        styleOverrides: { paper: { borderRadius: 4, backgroundColor: '#ECEDF4' } },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiOutlinedInput: {
        styleOverrides: { root: { backgroundColor: '#FFFFFF' } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: '#E7E8EE', fontSize: 13 },
          head: { fontSize: 12, color: '#44474E', fontWeight: 400, backgroundColor: '#F3F3FA' },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&.MuiTableRow-hover:hover': { backgroundColor: alpha(primary, 0.04) },
          },
        },
      },
      MuiTooltip: { defaultProps: { arrow: true } },
      MuiChip: { styleOverrides: { root: { borderRadius: 4 } } },
    },
  },
  viVN,
)
