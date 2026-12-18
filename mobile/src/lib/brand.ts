import Constants from 'expo-constants';

import seeratBrand from '../../brands/seerat-e-mustafa/brand.json';
import trustBrand from '../../brands/trust-in-allah/brand.json';
import qalamBrand from '../../brands/qalam-e-raza-ke-shahkar/brand.json';

type Palette = typeof seeratBrand.palette;

export type AudioPlaylist = {
  id: string;
  title: string;
  description?: string;
  youtubePlaylistUrl?: string | null;
  manifestPath?: string | null;
};

export type BrandConfig = {
  id: string;
  app: {
    name: string;
    slug: string;
    scheme: string;
    shortName?: string;
    packageId?: string;
    versionCode?: number;
    easProjectId?: string;
  };
  assets: Record<string, string>;
  splash: {
    backgroundColor: string;
    imageWidth: number;
  };
  storageNamespace: string;
  audio: {
    enabled: boolean;
    downloadTool: 'yt-dlp';
    sourceRepository?: string | null;
    playlists: AudioPlaylist[];
  };
  ui: {
    tagline: string;
    headerTitle: string;
    homeEyebrow: string;
    homeTitle: string;
    homeDescription: string;
    readYourWayEyebrow: string;
    readYourWayDescription: string;
    libraryEyebrow: string;
    libraryTitle: string;
    libraryDescription: string;
    collectionTitle: string;
    editionLabel: string;
    editionsLabel: string;
    searchEyebrow: string;
    searchTitle: string;
    searchDescription: string;
    searchSuggestions: string[];
    emptyLibrary: string;
    bookDescriptions: Record<string, string>;
    fallbackBookDescription: string;
  };
  palette: Palette;
};

const catalog: Record<string, BrandConfig> = {
  'qalam-e-raza-ke-shahkar': qalamBrand as BrandConfig,
  'seerat-e-mustafa': seeratBrand as BrandConfig,
  'trust-in-allah': trustBrand as BrandConfig,
};

type ExpoExtra = {
  projectId?: string;
  projectIds?: string[];
  brand?: BrandConfig;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;

export const projectId =
  process.env.EXPO_PUBLIC_PROJECT_ID || extra.projectId || seeratBrand.id;
export const projectIds = extra.projectIds || Object.keys(catalog);
export const brand: BrandConfig = catalog[projectId] ?? (seeratBrand as BrandConfig);

export const APP_NAME = brand.app.name;
export const STORAGE_NAMESPACE = brand.storageNamespace;
