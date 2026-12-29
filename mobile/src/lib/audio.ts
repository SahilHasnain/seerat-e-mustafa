import type { AudioPlaylist } from '@/lib/brand';

export type AudioEntry = {
  playlistIndex: number;
  videoId: string;
  title: string;
  audioUrl?: string | null;
  durationSeconds?: number | null;
  thumbnailUrl?: string | null;
};

export type AudioManifest = {
  schemaVersion: number;
  id: string;
  title: string;
  entries: AudioEntry[];
};

export function formatAudioTitle(title: string) {
  return title.replace(/\uFFFD/g, ' | ').replace(/\s{2,}/g, ' ').trim();
}

export function getManifestUrl(sourceRepository: string | null | undefined, playlist: AudioPlaylist): string | null {
  if (!sourceRepository) return null;
  const path = playlist.manifestPath || `manifests/${playlist.id}.json`;
  return new URL(path, sourceRepository.endsWith('/') ? sourceRepository : `${sourceRepository}/`).toString();
}

export async function fetchAudioManifest(
  sourceRepository: string | null | undefined,
  playlist: AudioPlaylist,
): Promise<AudioManifest | null> {
  const url = getManifestUrl(sourceRepository, playlist);
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Audio manifest request failed: ${response.status}`);
  const manifest = (await response.json()) as AudioManifest;
  if (manifest.id !== playlist.id || !Array.isArray(manifest.entries)) {
    throw new Error(`Invalid audio manifest for ${playlist.id}`);
  }
  const repository = sourceRepository!.replace(/\/+$/, '');
  return {
    ...manifest,
    entries: manifest.entries.map((entry) => ({
      ...entry,
      audioUrl:
        entry.audioUrl ||
        `${repository}/audio/${playlist.id}/${String(entry.playlistIndex).padStart(3, '0')}-${entry.videoId}.m4a`,
    })),
  };
}
