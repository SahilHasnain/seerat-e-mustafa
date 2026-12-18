import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { useAppColors } from '@/components/ui';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { brand } from '@/lib/brand';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const brandMarks: Record<string, ImageSourcePropType> = {
  'qalam-e-raza-ke-shahkar': require('../../brands/qalam-e-raza-ke-shahkar/assets/images/icon.png'),
  'seerat-e-mustafa': require('../../brands/seerat-e-mustafa/assets/images/icon.png'),
  'trust-in-allah': require('../../brands/trust-in-allah/assets/images/icon.png'),
};

export default function AppHeader({ showSearch = true }: { showSearch?: boolean }) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.header,
        Platform.OS === 'web' && styles.sticky,
        { backgroundColor: colors.background, borderBottomColor: colors.border, paddingTop: insets.top },
      ]}>
      <View style={[styles.inner, { maxWidth: MaxContentWidth }]}>
          <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to home"
          onPress={() => router.push('/')}
            style={({ pressed }) => [styles.brand, pressed && styles.pressed]}>
            <Image source={brandMarks[brand.id] ?? brandMarks['seerat-e-mustafa']} style={styles.mark} resizeMode="contain" />
            <Text style={[styles.brandText, { color: colors.text }]}>{brand.ui.headerTitle}</Text>
          </Pressable>

        <View style={styles.actions}>
          {showSearch ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open search"
              onPress={() => router.push('/search')}
              style={({ pressed }) => [
                styles.iconButton,
                { borderColor: colors.border, backgroundColor: colors.backgroundElement },
                pressed && styles.pressed,
              ]}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={18} tintColor={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { marginHorizontal: -20, paddingHorizontal: 20, borderBottomWidth: 1, paddingBottom: 14, marginBottom: 6 },
  sticky: { position: 'sticky' as never, top: 0, zIndex: 20 },
  inner: {
    width: '100%',
    alignSelf: 'center',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  mark: { width: 34, height: 34, borderRadius: 6 },
  brandText: { fontFamily: Fonts.serif, fontSize: 21, fontWeight: '400' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconButton: { width: 38, height: 38, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  accent: { color: Palette.accentStrong },
});
