import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_NAMESPACE } from '@/lib/brand';

const PREFIX = `${STORAGE_NAMESPACE}:`;
const SETTINGS_KEY = `${PREFIX}settings`;
const PROGRESS_KEY = `${PREFIX}progress`;
const LAST_READ_KEY = `${PREFIX}last-read`;
const BOOKMARKS_KEY = `${PREFIX}bookmarks`;
const AUDIO_PROGRESS_PREFIX = `${PREFIX}audio-progress:`;

export type ReaderSettings = {
  fontSize: number;
  lineSpacing: number;
};

export type SavedProgress = {
  slug: string;
  ratio: number;
  sectionNo?: number;
  sectionTitle?: string;
  updatedAt: number;
};

export type LastRead = {
  slug: string;
  title: string;
  ratio: number;
  updatedAt: number;
};

export type SavedBookmark = {
  id: string;
  slug: string;
  bookTitle: string;
  sectionNo: number;
  sectionTitle: string;
  preview: string;
  ratio: number;
  createdAt: number;
};

export const defaultSettings: ReaderSettings = {
  fontSize: 17,
  lineSpacing: 1.8,
};

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Reading remains usable when storage is unavailable.
  }
}

export async function getSettings(): Promise<ReaderSettings> {
  const saved = await readJson<Partial<ReaderSettings>>(SETTINGS_KEY);
  return {
    fontSize: clamp(Number(saved?.fontSize ?? defaultSettings.fontSize), 15, 26),
    lineSpacing: clamp(Number(saved?.lineSpacing ?? defaultSettings.lineSpacing), 1.6, 2.2),
  };
}

export async function saveSettings(settings: ReaderSettings): Promise<void> {
  await writeJson(SETTINGS_KEY, settings);
}

export async function getProgress(slug: string): Promise<SavedProgress | null> {
  const all = await readJson<Record<string, SavedProgress>>(PROGRESS_KEY);
  return all?.[slug] ?? null;
}

export async function saveProgress(progress: SavedProgress): Promise<void> {
  const all = (await readJson<Record<string, SavedProgress>>(PROGRESS_KEY)) ?? {};
  all[progress.slug] = progress;
  await writeJson(PROGRESS_KEY, all);
  await writeJson(LAST_READ_KEY, {
    slug: progress.slug,
    title: progress.sectionTitle ?? progress.slug,
    ratio: progress.ratio,
    updatedAt: progress.updatedAt,
  } satisfies LastRead);
}

export async function getLastRead(): Promise<LastRead | null> {
  return readJson<LastRead>(LAST_READ_KEY);
}

export async function getBookmarks(slug?: string): Promise<SavedBookmark[]> {
  const all = (await readJson<SavedBookmark[]>(BOOKMARKS_KEY)) ?? [];
  const filtered = slug ? all.filter((bookmark) => bookmark.slug === slug) : all;
  return [...filtered].sort((a, b) => b.createdAt - a.createdAt);
}

export async function toggleBookmark(bookmark: SavedBookmark): Promise<SavedBookmark[]> {
  const all = (await readJson<SavedBookmark[]>(BOOKMARKS_KEY)) ?? [];
  const exists = all.some((item) => item.id === bookmark.id);
  const next = exists ? all.filter((item) => item.id !== bookmark.id) : [bookmark, ...all];
  await writeJson(BOOKMARKS_KEY, next);
  return next;
}

export async function getAudioProgress(videoId: string): Promise<number> {
  try {
    const value = await AsyncStorage.getItem(`${AUDIO_PROGRESS_PREFIX}${videoId}`);
    const seconds = Number(value);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  } catch {
    return 0;
  }
}

export async function saveAudioProgress(videoId: string, seconds: number): Promise<void> {
  if (!videoId || !Number.isFinite(seconds) || seconds <= 0) return;
  try {
    await AsyncStorage.setItem(`${AUDIO_PROGRESS_PREFIX}${videoId}`, String(Math.floor(seconds)));
  } catch {
    // Playback remains usable when storage is unavailable.
  }
}

export async function clearAudioProgress(videoId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${AUDIO_PROGRESS_PREFIX}${videoId}`);
  } catch {
    // Playback remains usable when storage is unavailable.
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
