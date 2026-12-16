import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type TextMark = "bold" | "italic" | "code" | "superscript" | "subscript";
export type TextRun = { text: string; marks?: TextMark[]; href?: string };
export type BookListItem = { marker?: string; text: string; runs?: TextRun[] };

export type BookBlock = {
  sequenceNo?: number;
  blockType?: string;
  text?: string;
  runs?: TextRun[];
  items?: BookListItem[];
  listType?: "ordered" | "unordered";
};

export type BookSection = {
  sectionNo?: number;
  slug?: string;
  title?: string;
  titleRuns?: TextRun[];
  blocks?: BookBlock[];
};

export type Book = {
  schemaVersion?: string;
  slug: string;
  title: string;
  subtitle?: string;
  author?: string;
  language?: string;
  sourceFile?: string;
  pageCount?: number;
  sections?: BookSection[];
};

export type LibraryBook = {
  slug: string;
  title: string;
  author: string;
  language: string;
  cover?: string;
  description: string;
  sectionCount: number;
};

export type ReaderTopic = {
  id: string;
  number: string;
  title: string;
};

const booksDirectories = [path.join(process.cwd(), "content/books"), path.join(process.cwd(), "content/published-books")]
  .filter((directory) => existsSync(/*turbopackIgnore: true*/ directory));

function readBooksFrom(directory: string): Book[] {
  return readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync(path.join(directory, file), "utf8")) as Book)
    .filter((book) => book.slug && book.title);
}

export function getBooks(): Book[] {
  const bySlug = new Map<string, Book>();
  for (const directory of booksDirectories) {
    for (const book of readBooksFrom(directory)) {
      if (!bySlug.has(book.slug)) bySlug.set(book.slug, book);
    }
  }
  return [...bySlug.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function getBook(slug: string): Book | undefined {
  return getBooks().find((book) => book.slug === slug);
}

export function getLanguages(): string[] {
  const languages = new Set(getBooks().map((book) => book.language?.trim() || "Unspecified"));
  return [...languages].sort((a, b) => a.localeCompare(b));
}

const curatedDescriptions: Record<string, string> = {
  "seerate-mustafa": "A Roman Urdu Seerat of the Beloved Messenger ﷺ, arranged into searchable topics for calm, continuous reading.",
  "shifa-shareef-english": "An accessible English edition of Imam Qadi Iyad's Shifa Shareef.",
  "shifa-shareef-roman-urdu": "Shifa Shareef in Roman Urdu, with the full text preserved edition by edition.",
  "shifa-shareef-urdu-vol-1": "The first Urdu volume of Shifa Shareef, presented with its original Arabic and Urdu text.",
  "shifa-shareef-urdu-vol-2": "The second Urdu volume of Shifa Shareef, presented with its original Arabic and Urdu text.",
};

export function getBookDescription(book: Book): string {
  const curated = curatedDescriptions[book.slug];
  if (curated) return curated;
  const firstText = book.sections
    ?.flatMap((section) => section.blocks ?? [])
    .find((block) => block.blockType !== "heading" && (block.text?.trim() || block.runs?.length))?.text;
  return firstText?.replace(/\s+/g, " ").trim().slice(0, 170) || `${book.language || "Islamic literature"} · Read in the library`;
}

export function getBookCover(book: Book): string | undefined {
  const coverPath = path.join(process.cwd(), "public/covers", `${book.slug}.png`);
  return existsSync(coverPath) ? `/covers/${book.slug}.png` : undefined;
}

export function getLibraryBooks(): LibraryBook[] {
  return getBooks().map((book) => ({
    slug: book.slug,
    title: book.title,
    author: book.author?.trim() || "A work of Islamic knowledge",
    language: book.language?.trim() || "Unspecified",
    cover: getBookCover(book),
    description: getBookDescription(book),
    sectionCount: book.sections?.length ?? 0,
  }));
}

export function getTopics(book: Book): ReaderTopic[] {
  return (book.sections ?? []).map((section, index) => {
    const number = section.sectionNo ?? index + 1;
    return {
      id: `section-${number}`,
      number: String(number).padStart(3, "0"),
      title: section.title?.trim() || `Section ${number}`,
    };
  });
}

export function sectionId(section: BookSection, index: number): string {
  return `section-${section.sectionNo ?? index + 1}`;
}

export function languageTag(language?: string): string {
  const value = language?.toLowerCase() ?? "";
  if (value.includes("roman")) return "en";
  if (value.includes("urdu")) return "ur";
  if (value.includes("hindi")) return "hi";
  if (value.includes("arabic")) return "ar";
  if (value.includes("english")) return "en";
  return "en";
}
