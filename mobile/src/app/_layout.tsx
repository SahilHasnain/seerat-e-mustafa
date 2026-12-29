import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar, useColorScheme } from 'react-native';
import { NotoNastaliqUrdu_400Regular, useFonts } from '@expo-google-fonts/noto-nastaliq-urdu';
import { Colors } from '@/constants/theme';
import { AudioPlayerProvider } from '@/components/audio-player-provider';
import MiniAudioPlayer from '@/components/mini-audio-player';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme === 'dark' ? 'dark' : 'light'];
  const [fontsLoaded] = useFonts({ NotoNastaliqUrdu_400Regular });

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar
        barStyle={colorScheme === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
        translucent={false}
      />
      <AudioPlayerProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="book/[slug]" />
        </Stack>
        <MiniAudioPlayer />
      </AudioPlayerProvider>
    </ThemeProvider>
  );
}
