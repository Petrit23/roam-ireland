// Roam Ireland design system ("Outdoor Explorer", Gavin / Google Stitch, Dec 2026).
// Tokens copied from roam_ireland_design_system.md, light theme.
import type { TextStyle } from 'react-native';

export const colors = {
  primary: '#012D1D',              // deep forest green
  onPrimary: '#FFFFFF',
  primaryContainer: '#1B4332',
  onPrimaryContainer: '#86AF99',
  secondary: '#904D00',            // amber (XP, streaks, stamps)
  secondaryContainer: '#FE932C',
  onSecondaryContainer: '#663500',
  tertiary: '#002842',             // coastal Atlantic blue
  tertiaryContainer: '#003F63',
  onTertiaryContainer: '#67ACE6',
  accentAmber: '#D97707',
  accentCoastal: '#1D6FA5',
  success: '#1B4332',
  error: '#BA1A1A',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',
  background: '#FCF9F2',           // warm cream
  surface: '#FCF9F2',
  surfaceLowest: '#FFFFFF',
  surfaceLow: '#F6F3EC',
  surfaceContainer: '#F0EEE7',
  surfaceHigh: '#EBE8E1',
  surfaceHighest: '#E5E2DB',
  onSurface: '#1C1C18',
  onSurfaceVariant: '#414844',
  outline: '#717973',
  outlineVariant: '#C1C8C2',
  white: '#FFFFFF',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, section: 32, page: 16 };
export const radius = { sm: 8, default: 12, md: 16, lg: 20, xl: 24, full: 9999 };
export const minTap = 44;

// Font family names = the keys loaded with useFonts() in app/_layout.tsx.
// Static font files per weight, so we set fontFamily (not fontWeight).
export const fonts = {
  headingBold: 'RedHatText_700Bold',
  headingSemi: 'RedHatText_600SemiBold',
  body: 'InstrumentSans_400Regular',
  bodySemi: 'InstrumentSans_600SemiBold',
  mono: 'RedHatMono_600SemiBold',
};

const t = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): TextStyle => ({
  fontFamily, fontSize, lineHeight, letterSpacing, color: colors.onSurface,
});

export const type = {
  displayLg: t(fonts.headingBold, 30, 36, -0.4),     // display-lg-mobile
  headlineLg: t(fonts.headingBold, 28, 34, -0.3),
  headlineMd: t(fonts.headingBold, 22, 28, -0.2),
  titleLg: t(fonts.headingSemi, 18, 24, -0.1),
  titleMd: t(fonts.headingSemi, 16, 22),
  bodyLg: t(fonts.body, 16, 24),
  bodyMd: t(fonts.body, 14, 20),
  labelLg: t(fonts.bodySemi, 14, 20, 0.1),
  labelMd: t(fonts.bodySemi, 12, 16, 0.2),
  labelSm: t(fonts.bodySemi, 12, 14, 0.3),
  mono: { ...t(fonts.mono, 13, 18), fontVariant: ['tabular-nums'] } as TextStyle,
};

export const categoryLabel: Record<string, string> = {
  nature: 'Nature', history: 'History', town: 'Towns', adventure: 'Adventure',
  culture: 'Culture', coast: 'Coast', hidden_gem: 'Hidden gem',
};

// Coast = Atlantic blue per the spec; the rest from the green/amber palette.
export const categoryColor: Record<string, string> = {
  coast: colors.accentCoastal, history: colors.primaryContainer, nature: '#3F6653',
  culture: colors.accentAmber, town: colors.secondary, adventure: colors.tertiaryContainer,
  hidden_gem: colors.secondary,
};

export const formatXp = (n: number) => `${n.toLocaleString('en-IE')} XP`;
export const formatDistance = (m: number) =>
  m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
