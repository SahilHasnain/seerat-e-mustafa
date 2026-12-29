import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Palette } from '@/constants/theme';
import { brand } from '@/lib/brand';

export default function TabLayout() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Palette.accentStrong,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', letterSpacing: 0.2 },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name={{ ios: 'house', android: 'home', web: 'home' }} size={size - 1} tintColor={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name={{ ios: 'books.vertical', android: 'menu_book', web: 'menu_book' }} size={size - 1} tintColor={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          href: brand.audio.enabled ? (null as unknown as undefined) : undefined,
          tabBarIcon: ({ color, size }) => (
            <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={size - 1} tintColor={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="audio"
        options={{
          title: 'Audio',
          href: brand.audio.enabled ? undefined : (null as unknown as undefined),
          tabBarIcon: ({ color, size }) => (
            <SymbolView name={{ ios: 'headphones', android: 'headset', web: 'headset' }} size={size - 1} tintColor={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookmarks"
        options={{
          title: 'Saved',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name={{ ios: 'bookmark', android: 'bookmark', web: 'bookmark' }} size={size - 1} tintColor={color} />
          ),
        }}
      />
    </Tabs>
  );
}
