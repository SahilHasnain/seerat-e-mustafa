import type { PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Fonts, MaxContentWidth, Palette } from '@/constants/theme';

export function useAppColors() {
  const scheme = useColorScheme();
  return Colors[scheme === 'dark' ? 'dark' : 'light'];
}

export function Page({
  children,
  scroll = true,
  contentStyle,
}: PropsWithChildren<{ scroll?: boolean; contentStyle?: StyleProp<ViewStyle> }>) {
  const colors = useAppColors();
  const content = scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, contentStyle]}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.page, { backgroundColor: colors.background }]}>
      {content}
    </SafeAreaView>
  );
}

export function Eyebrow({ children, style, ...props }: TextProps) {
  return (
    <Text {...props} style={[styles.eyebrow, { color: Palette.accentStrong }, style]}>
      {children}
    </Text>
  );
}

export function Heading({ children, style, ...props }: TextProps) {
  const colors = useAppColors();
  return (
    <Text {...props} style={[styles.heading, { color: colors.text }, style]}>
      {children}
    </Text>
  );
}

export function BodyText({ children, style, ...props }: TextProps) {
  const colors = useAppColors();
  return (
    <Text {...props} style={[styles.body, { color: colors.textSecondary }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, ...props }: ViewProps) {
  const colors = useAppColors();
  return (
    <View
      {...props}
      style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

type AppButtonProps = PressableProps & {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'quiet';
  style?: StyleProp<ViewStyle>;
};

export function AppButton({ children, variant = 'primary', style, disabled, ...props }: AppButtonProps) {
  const colors = useAppColors();
  const palette =
    variant === 'primary'
      ? { backgroundColor: Palette.accent, borderColor: Palette.accent, text: Palette.white }
      : variant === 'secondary'
        ? { backgroundColor: colors.backgroundElement, borderColor: colors.border, text: colors.text }
        : { backgroundColor: 'transparent', borderColor: 'transparent', text: Palette.accentStrong };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      {...props}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
        variant === 'quiet' && styles.quietButton,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        typeof style === 'function' ? undefined : style,
      ]}>
      <Text style={[styles.buttonText, { color: palette.text }]}>{children}</Text>
    </Pressable>
  );
}

export function Pill({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'green' }) {
  const current = tone === 'green'
    ? { bg: '#E8EFE8', fg: Palette.inkGreen, border: '#C9D6C9' }
    : { bg: Palette.accentSoft, fg: Palette.accentStrong, border: '#DEC89C' };
  return (
    <View style={[styles.pill, { backgroundColor: current.bg, borderColor: current.border }]}>
      <Text style={[styles.pillText, { color: current.fg }]}>{children}</Text>
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  const colors = useAppColors();
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {action}
    </View>
  );
}

export function ProgressTrack({ value }: { value: number }) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ now: Math.round(clamped * 100), min: 0, max: 100 }}>
      <View style={[styles.trackFill, { width: `${clamped * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 20,
  },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 2.4, textTransform: 'uppercase' },
  heading: { fontFamily: Fonts.serif, fontSize: 30, lineHeight: 36, fontWeight: '400' },
  body: { fontSize: 14, lineHeight: 24 },
  card: { borderRadius: 6, borderWidth: 1, padding: 18 },
  button: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  quietButton: { minHeight: 38, paddingHorizontal: 8 },
  buttonText: { fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, alignSelf: 'flex-start' },
  pillText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionTitle: { fontFamily: Fonts.serif, fontSize: 28, lineHeight: 34 },
  track: { height: 3, borderRadius: 999, backgroundColor: '#E6DDD0', overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 999, backgroundColor: Palette.accent },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
});
