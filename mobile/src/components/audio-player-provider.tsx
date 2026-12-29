import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { type AudioEntry } from '@/lib/audio';
import { getAudioProgress, saveAudioProgress } from '@/lib/storage';

type AudioPlayerContextValue = {
  currentEntry: AudioEntry | null;
  playing: boolean;
  buffering: boolean;
  currentTime: number;
  duration: number;
  playEntry: (entry: AudioEntry) => void;
  togglePlayback: () => void;
  pause: () => void;
  stop: () => void;
  seekTo: (seconds: number) => void;
  seekBy: (seconds: number) => void;
};

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: PropsWithChildren) {
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [currentEntry, setCurrentEntry] = useState<AudioEntry | null>(null);
  const currentEntryRef = useRef<AudioEntry | null>(null);
  const playbackRequestRef = useRef(0);
  const lastSavedRef = useRef<{ videoId: string; seconds: number }>({ videoId: '', seconds: 0 });

  useEffect(() => {
    currentEntryRef.current = currentEntry;
  }, [currentEntry]);

  const persistProgress = (entry: AudioEntry | null, seconds: number, force = false) => {
    if (!entry || !Number.isFinite(seconds) || seconds <= 0) return;
    const last = lastSavedRef.current;
    if (last.videoId === entry.videoId && Math.abs(seconds - last.seconds) < 1) return;
    if (!force && last.videoId === entry.videoId && Math.abs(seconds - last.seconds) < 5) return;
    lastSavedRef.current = { videoId: entry.videoId, seconds };
    void saveAudioProgress(entry.videoId, seconds);
  };

  useEffect(() => {
    persistProgress(currentEntry, player.currentTime, !status.playing);
  }, [currentEntry, player, status.currentTime, status.playing]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        persistProgress(currentEntryRef.current, player.currentTime, true);
      }
    });
    return () => subscription.remove();
  }, [player]);

  useEffect(
    () => () => {
      const entry = currentEntryRef.current;
      if (entry) void saveAudioProgress(entry.videoId, player.currentTime);
    },
    [player]
  );

  const value = useMemo<AudioPlayerContextValue>(() => {
    const playEntry = (entry: AudioEntry) => {
      if (!entry.audioUrl) return;
      const requestId = ++playbackRequestRef.current;
      const previousEntry = currentEntryRef.current;
      const isSameEntry = previousEntry?.videoId === entry.videoId;

      if (!isSameEntry) {
        if (previousEntry) persistProgress(previousEntry, player.currentTime, true);
        player.replace(entry.audioUrl);
        lastSavedRef.current = { videoId: entry.videoId, seconds: 0 };
        setCurrentEntry(entry);
        currentEntryRef.current = entry;
        player.setActiveForLockScreen(true, {
          title: entry.title,
          artist: 'Seerat e Mustafa',
          albumTitle: 'Audio series',
          artworkUrl: entry.thumbnailUrl || undefined,
        });

        void (async () => {
          const savedSeconds = await getAudioProgress(entry.videoId);
          if (requestId !== playbackRequestRef.current || currentEntryRef.current?.videoId !== entry.videoId) return;
          const duration = entry.durationSeconds || player.duration || 0;
          const resumeAt = duration > 0 ? Math.min(savedSeconds, Math.max(duration - 1, 0)) : savedSeconds;
          if (resumeAt > 0) {
            try {
              await player.seekTo(resumeAt);
            } catch {
              // Start from the beginning when the saved position cannot be restored.
            }
          }
          if (requestId !== playbackRequestRef.current || currentEntryRef.current?.videoId !== entry.videoId) return;
          player.play();
        })();
        return;
      }

      player.play();
    };

    const stop = () => {
      const entry = currentEntryRef.current;
      if (entry) persistProgress(entry, player.currentTime, true);
      playbackRequestRef.current += 1;
      player.pause();
      void player.seekTo(0);
      player.setActiveForLockScreen(false);
      setCurrentEntry(null);
      currentEntryRef.current = null;
    };

    const seekTo = (seconds: number) => {
      const target = Math.max(0, seconds);
      persistProgress(currentEntryRef.current, target, true);
      void player.seekTo(target);
    };

    return {
      currentEntry,
      playing: status.playing,
      buffering: status.isBuffering,
      currentTime: status.currentTime,
      duration: currentEntry?.durationSeconds || status.duration || 0,
      playEntry,
      togglePlayback: () => (status.playing ? player.pause() : player.play()),
      pause: () => player.pause(),
      stop,
      seekTo,
      seekBy: (seconds) => {
        const duration = currentEntry?.durationSeconds || status.duration || player.duration || 0;
        seekTo(Math.min(player.currentTime + seconds, duration || Infinity));
      },
    };
  }, [currentEntry, player, status.currentTime, status.duration, status.isBuffering, status.playing]);

  return <AudioPlayerContext.Provider value={value}>{children}</AudioPlayerContext.Provider>;
}

export function useAudioPlayerContext() {
  const context = useContext(AudioPlayerContext);
  if (!context) throw new Error('useAudioPlayerContext must be used inside AudioPlayerProvider');
  return context;
}
