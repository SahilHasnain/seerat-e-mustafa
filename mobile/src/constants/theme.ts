import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#28251E',
    background: '#FBF8F1',
    backgroundElement: '#FFFDF8',
    backgroundSelected: '#F2ECDF',
    backgroundMuted: '#F2ECDF',
    textSecondary: '#5F5A50',
    textTertiary: '#777266',
    border: '#E6DFD1',
    heroText: '#FBF8F1',
    heroMuted: '#D8D0C1',
  },
  dark: {
    text: '#F3EEE4',
    background: '#1C1A16',
    backgroundElement: '#25231E',
    backgroundSelected: '#302D26',
    backgroundMuted: '#2A2722',
    textSecondary: '#D0C9BA',
    textTertiary: '#A8A195',
    border: '#3A3731',
    heroText: '#FBF8F1',
    heroMuted: '#D8D0C1',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Palette = {
  accent: '#A87532',
  accentStrong: '#805522',
  accentSoft: '#E8D6B5',
  inkGreen: '#495748',
  paper: '#EEE5D5',
  line: '#E6DFD1',
  danger: '#A24A3F',
  white: '#FFFFFF',
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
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
