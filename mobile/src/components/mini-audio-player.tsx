import { useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Image, ImageBackground, Modal, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppColors } from '@/components/ui';
import { Palette } from '@/constants/theme';
import { formatAudioTitle } from '@/lib/audio';
import { useAudioPlayerContext } from '@/components/audio-player-provider';

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export default function MiniAudioPlayer() {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const [fullPlayerVisible, setFullPlayerVisible] = useState(false);
  const { currentEntry, playing, buffering, currentTime, duration, togglePlayback, stop } = useAudioPlayerContext();

  if (!currentEntry) return null;
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <>
      <View style={[styles.container, { bottom: 62 + insets.bottom, backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open full audio player"
          onPress={() => setFullPlayerVisible(true)}
          style={({ pressed }) => [styles.entry, pressed && styles.pressed]}>
          {currentEntry.thumbnailUrl ? (
            <Image source={{ uri: currentEntry.thumbnailUrl }} style={styles.thumbnail} />
          ) : (
            <View style={[styles.thumbnailFallback, { backgroundColor: Palette.accentSoft }]}>
              <Text style={[styles.thumbnailText, { color: Palette.accentStrong }]}>♪</Text>
            </View>
          )}
          <View style={styles.copy}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{formatAudioTitle(currentEntry.title)}</Text>
            <Text style={[styles.meta, { color: colors.textTertiary }]}>{formatTime(currentTime)} / {formatTime(duration)}</Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause audio' : 'Resume audio'}
          onPress={togglePlayback}
          style={({ pressed }) => [styles.control, { borderColor: colors.border }, pressed && styles.pressed]}>
          {buffering ? <ActivityIndicator size="small" color={Palette.accentStrong} /> : <Text style={[styles.controlText, { color: colors.text }]}>{playing ? 'Ⅱ' : '▶'}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close audio player"
          onPress={stop}
          style={({ pressed }) => [styles.close, { borderColor: colors.border }, pressed && styles.pressed]}>
          <Text style={[styles.closeText, { color: colors.textSecondary }]}>×</Text>
        </Pressable>
      </View>

      <Modal
        visible={fullPlayerVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setFullPlayerVisible(false)}>
        <FullAudioPlayer onClose={() => setFullPlayerVisible(false)} />
      </Modal>
    </>
  );
}

function FullAudioPlayer({ onClose }: { onClose: () => void }) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const [seekBarWidth, setSeekBarWidth] = useState(0);
  const { currentEntry, playing, buffering, currentTime, duration, togglePlayback, seekTo, seekBy } = useAudioPlayerContext();
  if (!currentEntry) return null;
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const handleSeek = (event: GestureResponderEvent) => {
    if (duration <= 0 || seekBarWidth <= 0) return;
    const ratio = Math.min(Math.max(event.nativeEvent.locationX / seekBarWidth, 0), 1);
    seekTo(ratio * duration);
  };

  return (
    <ImageBackground
      source={require('../../brands/seerat-e-mustafa/assets/images/background-v2.png')}
      resizeMode="cover"
      style={[styles.fullScreen, { marginBottom: 62 + insets.bottom, paddingTop: insets.top + 12, paddingBottom: 20 }]}
      imageStyle={styles.fullBackgroundImage}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to audio list"
        onPress={onClose}
        style={({ pressed }) => [styles.dismiss, { backgroundColor: colors.backgroundElement, borderColor: colors.border }, pressed && styles.pressed]}>
        <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} tintColor={colors.text} />
        <Text style={[styles.dismissText, { color: colors.text }]}>Back</Text>
      </Pressable>
      <View style={styles.fullContent}>
        <Text style={[styles.fullTitle, { color: colors.text }]} numberOfLines={3}>{formatAudioTitle(currentEntry.title)}</Text>
        <View style={styles.seekArea}>
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel="Seek audio position"
            onLayout={(event) => setSeekBarWidth(event.nativeEvent.layout.width)}
            onPress={handleSeek}
            style={[styles.seekTrack, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </Pressable>
          <View style={styles.timeRow}>
            <Text style={[styles.time, { color: colors.textTertiary }]}>{formatTime(currentTime)}</Text>
            <Text style={[styles.time, { color: colors.textTertiary }]}>-{formatTime(Math.max(duration - currentTime, 0))}</Text>
          </View>
        </View>
        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Seek back 10 seconds" onPress={() => seekBy(-10)} style={styles.seekButton}>
            <MaterialIcons name="replay-10" size={30} color="#17130B" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pause audio' : 'Play audio'} onPress={togglePlayback} style={[styles.playButton, { backgroundColor: Palette.accentStrong }]}>
            {buffering ? <ActivityIndicator color={Palette.white} /> : <Text style={styles.playText}>{playing ? 'Ⅱ' : '▶'}</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Seek forward 30 seconds" onPress={() => seekBy(30)} style={styles.seekButton}>
            <MaterialIcons name="forward-30" size={30} color="#17130B" />
          </Pressable>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', left: 0, right: 0, zIndex: 40, minHeight: 68, borderTopWidth: 1, borderBottomWidth: 1, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 9 },
  progressTrack: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  progressFill: { height: '100%', backgroundColor: Palette.accentStrong },
  entry: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  thumbnail: { width: 42, height: 42, borderRadius: 4 },
  thumbnailFallback: { width: 42, height: 42, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  thumbnailText: { fontSize: 22 },
  copy: { flex: 1, gap: 3 },
  title: { fontSize: 13, fontWeight: '600' },
  meta: { fontSize: 10 },
  control: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  controlText: { fontSize: 15, fontWeight: '700' },
  close: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 22, lineHeight: 25 },
  fullScreen: { flex: 1 },
  fullBackgroundImage: { opacity: 1 },
  dismiss: { alignSelf: 'flex-start', minHeight: 38, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dismissText: { fontSize: 13, fontWeight: '700' },
  fullContent: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 24, gap: 16 },
  fullTitle: { width: '100%', textAlign: 'center', fontSize: 23, lineHeight: 31, fontWeight: '700' },
  seekArea: { width: '100%', marginTop: 20 },
  seekTrack: { height: 5, borderRadius: 999, overflow: 'hidden' },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  time: { fontSize: 11 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 26, marginTop: 20 },
  seekButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  playButton: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  playText: { color: Palette.white, fontSize: 25, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
