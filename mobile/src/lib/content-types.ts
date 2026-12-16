export type SourceRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  link?: string;
  style?: string;
};

export type SourceBlock = {
  sequenceNo?: number;
  blockType?: string;
  listType?: string;
  level?: number;
  text?: string;
  runs?: SourceRun[];
  items?: (string | Record<string, unknown>)[];
};

export type SourceSection = {
  sectionNo?: number;
  slug?: string;
  title?: string;
  blocks?: SourceBlock[];
};

export type SourceBook = {
  slug: string;
  title: string;
  author?: string;
  language?: string;
  subtitle?: string;
  sections?: SourceSection[];
};

export type BookBlock = {
  id: string;
  type: 'heading' | 'content' | 'list';
  text: string;
  runs?: SourceRun[];
  listType?: string;
  level?: number;
  items?: (string | Record<string, unknown>)[];
};

export type BookSection = {
  id: string;
  number: number;
  title: string;
  blocks: BookBlock[];
  text: string;
};

export type Book = {
  slug: string;
  title: string;
  author?: string;
  language: string;
  subtitle?: string;
  description: string;
  sections: BookSection[];
  sectionCount: number;
  isRtl: boolean;
};

export type BookSearchResult = {
  key: string;
  book: Book;
  section: BookSection;
  snippet: string;
};
