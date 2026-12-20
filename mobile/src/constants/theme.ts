import '@/global.css';

import { Platform } from 'react-native';

import { brand } from '@/lib/brand';

export const Colors = {
  light: brand.palette.light,
  dark: brand.palette.dark,
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Palette = {
  accent: brand.palette.accent,
  accentStrong: brand.palette.accentStrong,
  accentSoft: brand.palette.accentSoft,
  inkGreen: brand.palette.inkGreen,
  paper: brand.palette.paper,
  line: brand.palette.line,
  danger: brand.palette.danger,
  white: brand.palette.white,
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    urdu: 'NotoNastaliqUrdu_400Regular',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    urdu: 'NotoNastaliqUrdu_400Regular',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    urdu: "'Noto Nastaliq Urdu', serif",
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 800;
export const ReadingWidth = 680;
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
