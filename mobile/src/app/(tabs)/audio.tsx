import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import * as Linking from 'expo-linking';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import AppHeader from '@/components/app-header';
import { BodyText, Card, Eyebrow, Heading, useAppColors } from '@/components/ui';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { brand } from '@/lib/brand';
import { type AudioEntry, type AudioManifest, fetchAudioManifest } from '@/lib/audio';

export default function AudioScreen() {
  const colors = useAppColors();
  const [manifests, setManifests] = useState<Record<string, AudioManifest>>({});
  const [loading, setLoading] = useState(Boolean(brand.audio.sourceRepository));
  const [error, setError] = useState<string | null>(null);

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
      brand.audio.playlists.map(async (playlist) => [playlist.id, await fetchAudioManifest(brand.audio.sourceRepository, playlist)] as const)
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

      {brand.audio.playlists.map((playlist) => {
        const manifest = manifests[playlist.id];
        return (
          <View key={playlist.id} style={styles.series}>
            <Card style={styles.seriesHeader}>
              <View style={styles.seriesCopy}>
                <Eyebrow>SERIES</Eyebrow>
                <Text style={[styles.seriesTitle, { color: colors.text }]}>{playlist.title}</Text>
                <BodyText>
                  {manifest ? `${manifest.entries.length} episodes` : 'Episodes will be available from the audio repository.'}
                </BodyText>
              </View>
              {playlist.youtubePlaylistUrl ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void Linking.openURL(playlist.youtubePlaylistUrl as string)}
                  style={({ pressed }) => [styles.linkButton, { borderColor: colors.border }, pressed && styles.pressed]}>
                  <Text style={[styles.linkText, { color: Palette.accentStrong }]}>Playlist {'>'}</Text>
                </Pressable>
              ) : null}
            </Card>
            {manifest?.entries.map((entry) => (
              <EpisodeRow key={entry.videoId} entry={entry} />
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

function EpisodeRow({ entry }: { entry: AudioEntry }) {
  const colors = useAppColors();
  const player = useAudioPlayer(entry.audioUrl || null, { updateInterval: 1000 });
  const status = useAudioPlayerStatus(player);
  const duration = entry.durationSeconds || status.duration;
  const progress = duration > 0 ? Math.min(1, status.currentTime / duration) : 0;
  const durationLabel = useMemo(() => formatDuration(duration), [duration]);

  return (
    <Card style={styles.episode}>
      <View style={styles.episodeCopy}>
        <Text style={[styles.episodeTitle, { color: colors.text }]} numberOfLines={2}>
          {entry.playlistIndex}. {entry.title}
        </Text>
        {entry.audioUrl ? (
          <Text style={[styles.episodeMeta, { color: colors.textTertiary }]}>
            {durationLabel}{progress > 0 ? ` · ${Math.round(progress * 100)}%` : ''}
          </Text>
        ) : (
          <Text style={[styles.episodeMeta, { color: colors.textTertiary }]}>Audio file pending publication</Text>
        )}
      </View>
      {entry.audioUrl ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.playing ? `Pause ${entry.title}` : `Play ${entry.title}`}
          onPress={() => (status.playing ? player.pause() : startPlayback(player, entry))}
          style={({ pressed }) => [styles.playButton, { backgroundColor: Palette.accentStrong }, pressed && styles.pressed]}>
          <Text style={styles.playText}>{status.playing ? 'Ⅱ' : '▶'}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

function startPlayback(player: ReturnType<typeof useAudioPlayer>, entry: AudioEntry) {
  player.setActiveForLockScreen(true, {
    title: entry.title,
    artist: 'Seerat e Mustafa',
    albumTitle: 'Audio series',
    artworkUrl: entry.thumbnailUrl || undefined,
  });
  player.play();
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
  series: { gap: 10 },
  seriesHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  seriesCopy: { flex: 1, gap: 7 },
  seriesTitle: { fontFamily: Fonts.serif, fontSize: 23, lineHeight: 29 },
  linkButton: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 9 },
  linkText: { fontSize: 12, fontWeight: '700' },
  episode: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  episodeCopy: { flex: 1, gap: 4 },
  episodeTitle: { fontSize: 15, lineHeight: 21 },
  episodeMeta: { fontSize: 11 },
  playButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  playText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
