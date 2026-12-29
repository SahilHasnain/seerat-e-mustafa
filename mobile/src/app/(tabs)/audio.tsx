import { setAudioModeAsync } from 'expo-audio';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import AppHeader from '@/components/app-header';
import { useAudioPlayerContext } from '@/components/audio-player-provider';
import { BodyText, Card, Eyebrow, Heading, useAppColors } from '@/components/ui';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { formatAudioTitle, type AudioEntry, type AudioManifest, fetchAudioManifest } from '@/lib/audio';
import { brand } from '@/lib/brand';

const playlists = brand.audio.playlists;

export default function AudioScreen() {
  const colors = useAppColors();
  const [manifests, setManifests] = useState<Record<string, AudioManifest>>({});
  const [loading, setLoading] = useState(Boolean(brand.audio.sourceRepository));
  const [error, setError] = useState<string | null>(null);
  const [selectedSeriesId, setSelectedSeriesId] = useState(playlists[0]?.id ?? '');
  const [seriesMenuOpen, setSeriesMenuOpen] = useState(false);

  const selectedPlaylist = playlists.find((playlist) => playlist.id === selectedSeriesId) ?? playlists[0];
  const selectedManifest = selectedPlaylist ? manifests[selectedPlaylist.id] : undefined;

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    });
  }, []);

  useEffect(() => {
    let active = true;
    if (!brand.audio.sourceRepository) {
      return () => {
        active = false;
      };
    }

    Promise.all(
      playlists.map(async (playlist) => [playlist.id, await fetchAudioManifest(brand.audio.sourceRepository, playlist)] as const)
    )
      .then((results) => {
        if (!active) return;
        setManifests(Object.fromEntries(results.filter((entry): entry is [string, AudioManifest] => Boolean(entry[1]))));
      })
      .catch((manifestError: unknown) => {
        if (active) setError(manifestError instanceof Error ? manifestError.message : 'Unable to load audio manifests.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { maxWidth: MaxContentWidth }]}>
      <AppHeader />
      <View style={styles.hero}>
        <Eyebrow>AUDIO SERIES</Eyebrow>
        <Heading style={styles.title}>Listen and reflect</Heading>
        <BodyText>Choose an episode to listen to. Playback continues when the app is in the background.</BodyText>
      </View>

      {loading ? (
        <Card style={styles.state}>
          <ActivityIndicator color={Palette.accentStrong} />
          <BodyText>Loading audio episodes…</BodyText>
        </Card>
      ) : null}
      {error ? <Card style={styles.state}><BodyText>{error}</BodyText></Card> : null}
      {!brand.audio.sourceRepository ? (
        <Card style={styles.state}>
          <Eyebrow>SOURCE REPOSITORY PENDING</Eyebrow>
          <BodyText>
            The downloaded audio will appear here after the approved source repository is published.
          </BodyText>
        </Card>
      ) : null}

      {selectedPlaylist ? (
        playlists.length > 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose audio series"
            accessibilityState={{ expanded: seriesMenuOpen }}
            onPress={() => setSeriesMenuOpen(true)}
            style={({ pressed }) => [
              styles.seriesHeader,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              pressed && styles.pressed,
            ]}>
            <View style={styles.seriesCopy}>
              <Eyebrow>SERIES</Eyebrow>
              <Text style={[styles.seriesTitle, { color: colors.text }]}>{selectedPlaylist.title}</Text>
              <BodyText>{seriesCountLabel(selectedManifest)}</BodyText>
            </View>
            <Text style={[styles.seriesChevron, { color: Palette.accentStrong }]}>▾</Text>
          </Pressable>
        ) : (
          <Card style={styles.seriesHeader}>
            <View style={styles.seriesCopy}>
              <Eyebrow>SERIES</Eyebrow>
              <Text style={[styles.seriesTitle, { color: colors.text }]}>{selectedPlaylist.title}</Text>
              <BodyText>{seriesCountLabel(selectedManifest)}</BodyText>
            </View>
          </Card>
        )
      ) : null}

      {selectedManifest?.entries.map((entry) => (
        <EpisodeRow key={entry.videoId} entry={entry} />
      ))}

      <Modal visible={seriesMenuOpen} transparent animationType="fade" onRequestClose={() => setSeriesMenuOpen(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setSeriesMenuOpen(false)}>
          <Pressable
            style={[styles.menuSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={(event) => event.stopPropagation()}>
            <Eyebrow>AUDIO SERIES</Eyebrow>
            <Heading style={styles.menuTitle}>Choose series</Heading>
            {playlists.map((playlist) => {
              const active = playlist.id === selectedPlaylist?.id;
              return (
                <Pressable
                  key={playlist.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setSelectedSeriesId(playlist.id);
                    setSeriesMenuOpen(false);
                  }}
                  style={[
                    styles.menuRow,
                    {
                      borderColor: active ? Palette.accentSoft : colors.border,
                      backgroundColor: active ? Palette.accentSoft : colors.backgroundElement,
                    },
                  ]}>
                  <View style={styles.menuCopy}>
                    <Text style={[styles.menuRowTitle, { color: colors.text }]}>{playlist.title}</Text>
                    <Text style={[styles.menuRowMeta, { color: colors.textSecondary }]}>
                      {seriesCountLabel(manifests[playlist.id])}
                    </Text>
                  </View>
                  {active ? <Text style={[styles.current, { color: Palette.accentStrong }]}>Current</Text> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

function seriesCountLabel(manifest: AudioManifest | undefined) {
  if (!manifest) return 'Episodes will be available from the audio repository.';
  const count = manifest.entries.length;
  return `${count} ${count === 1 ? 'episode' : 'episodes'}`;
}

function EpisodeRow({ entry }: { entry: AudioEntry }) {
  const colors = useAppColors();
  const { currentEntry, playing, currentTime, duration, playEntry, pause } = useAudioPlayerContext();
  const title = formatAudioTitle(entry.title);
  const isCurrent = currentEntry?.videoId === entry.videoId;
  const isPlaying = isCurrent && playing;
  const displayDuration = entry.durationSeconds || (isCurrent ? duration : 0);
  const progress = isCurrent && displayDuration > 0 ? Math.min(1, currentTime / displayDuration) : 0;

  return (
    <Card style={styles.episode}>
      <View style={styles.episodeCopy}>
          <Text style={[styles.episodeTitle, { color: colors.text }]} numberOfLines={2}>
          {entry.playlistIndex}. {title}
        </Text>
        {entry.audioUrl ? (
          <Text style={[styles.episodeMeta, { color: colors.textTertiary }]}>
            {formatDuration(displayDuration)}{progress > 0 ? ` · ${Math.round(progress * 100)}%` : ''}
          </Text>
        ) : (
          <Text style={[styles.episodeMeta, { color: colors.textTertiary }]}>Audio file pending publication</Text>
        )}
      </View>
      {entry.audioUrl ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? `Pause ${title}` : `Play ${title}`}
          onPress={() => (isPlaying ? pause() : playEntry(entry))}
          style={({ pressed }) => [styles.playButton, { backgroundColor: Palette.accentStrong }, pressed && styles.pressed]}>
          <Text style={styles.playText}>{isPlaying ? 'Ⅱ' : '▶'}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Audio';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 36, gap: 22 },
  hero: { gap: 10, paddingTop: 12 },
  title: { fontSize: 42, lineHeight: 48 },
  state: { gap: 8 },
  seriesHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderWidth: 1, borderRadius: 6, padding: 18 },
  seriesCopy: { flex: 1, gap: 7 },
  seriesTitle: { fontFamily: Fonts.serif, fontSize: 23, lineHeight: 29 },
  seriesChevron: { fontSize: 22, lineHeight: 28 },
  episode: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  episodeCopy: { flex: 1, gap: 4 },
  episodeTitle: { fontSize: 15, lineHeight: 21 },
  episodeMeta: { fontSize: 11 },
  playButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  playText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.72 },
  menuBackdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(40,37,30,0.3)' },
  menuSheet: { width: '100%', maxWidth: 520, alignSelf: 'center', borderWidth: 1, borderRadius: 10, padding: 18, gap: 10 },
  menuTitle: { fontSize: 27, lineHeight: 33, marginBottom: 4 },
  menuRow: { minHeight: 64, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  menuCopy: { flex: 1, gap: 4 },
  menuRowTitle: { fontSize: 15, fontWeight: '700' },
  menuRowMeta: { fontSize: 12 },
  current: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
});
