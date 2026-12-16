export type SavedReadingPosition = {
  scrollY: number;
  progress: number;
};

export type LastRead = {
  slug: string;
  title: string;
  progress: number;
  updatedAt: number;
};

export type ReaderSettings = {
  fontSize: number;
  lineHeight: number;
  width: number;
};

export const defaultReaderSettings: ReaderSettings = {
  fontSize: 17,
  lineHeight: 1.95,
  width: 820,
};

export const settingsKey = (slug: string) => `seerat-e-mustafa:reader-settings:${slug}`;
export const positionKey = (slug: string) => `seerat-e-mustafa:reader-position:${slug}`;
export const globalLastReadKey = "seerat-e-mustafa:last-read";
