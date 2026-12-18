import type { Book, BookBlock, BookSearchResult, BookSection, SourceBlock, SourceBook, SourceSection } from '@/lib/content-types';
import { brand, projectId } from '@/lib/brand';

import { sourceBooks as seeratSourceBooks } from '../../brands/seerat-e-mustafa/content/books.generated';
import { sourceBooks as trustSourceBooks } from '../../brands/trust-in-allah/content/books.generated';
import { sourceBooks as qalamSourceBooks } from '../../brands/qalam-e-raza-ke-shahkar/content/books.generated';

const sourceBooksByBrand: Record<string, readonly SourceBook[]> = {
  'qalam-e-raza-ke-shahkar': qalamSourceBooks,
  'seerat-e-mustafa': seeratSourceBooks,
  'trust-in-allah': trustSourceBooks,
};

function blockText(block: SourceBlock): string {
  if (typeof block.text === 'string' && block.text.trim()) return block.text;
  if (Array.isArray(block.runs)) return block.runs.map((run) => run?.text ?? '').join('');
  if (Array.isArray(block.items)) {
    return block.items
      .map((item) => (typeof item === 'string' ? item : Object.values(item ?? {}).join(' ')))
      .join('\n');
  }
  return '';
}

function prepareBlock(block: SourceBlock, index: number): BookBlock | null {
  const text = blockText(block);
  if (!text.trim()) return null;
  const type = block.blockType === 'heading' ? 'heading' : block.listType ? 'list' : 'content';
  return {
    id: `block-${index}-${block.sequenceNo ?? index}`,
    type,
    text,
    runs: block.runs,
    listType: block.listType,
    level: block.level,
    items: block.items,
  };
}

function prepareSection(section: SourceSection, index: number): BookSection {
  const blocks = (section?.blocks ?? [])
    .map((block, blockIndex) => prepareBlock(block, blockIndex))
    .filter((block): block is BookBlock => Boolean(block));
  const title = section?.title?.trim() || `Section ${index + 1}`;
  return {
    id: String(section?.sectionNo ?? index + 1),
    number: section?.sectionNo ?? index + 1,
    title,
    blocks,
    text: blocks.map((block) => block.text).join('\n'),
  };
}

function prepareBook(source: SourceBook): Book {
  const sections = (source.sections ?? []).map(prepareSection);
  return {
    slug: source.slug,
    title: source.title,
    author: source.author,
    language: source.language || 'Unknown',
    subtitle: source.subtitle,
    description: brand.ui.bookDescriptions[source.slug] || brand.ui.fallbackBookDescription,
    sections,
    sectionCount: sections.length,
    isRtl: source.language === 'Urdu' || source.language === 'Arabic',
  };
}

const selectedSourceBooks = sourceBooksByBrand[projectId] ?? seeratSourceBooks;

export const books: readonly Book[] = selectedSourceBooks.map(prepareBook);

export function getBook(slug: string | undefined | null): Book | undefined {
  if (!slug) return undefined;
  return books.find((book) => book.slug === slug);
}

export function getRelatedBooks(book: Book): readonly Book[] {
  if (book.slug.startsWith('shifa-shareef-')) {
    return books.filter((candidate) => candidate.slug.startsWith('shifa-shareef-'));
  }
  return [book];
}

export function getLanguages(): string[] {
  return Array.from(new Set(books.map((book) => book.language))).sort();
}

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeSnippet(text: string, matchIndex: number, matchLength: number): string {
  const start = Math.max(0, matchIndex - 80);
  const end = Math.min(text.length, matchIndex + matchLength + 140);
  const prefix = start > 0 ? '… ' : '';
  const suffix = end < text.length ? ' …' : '';
  return `${prefix}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${suffix}`;
}

export function searchBooks(rawQuery: string, bookSlug?: string, limit = 60): BookSearchResult[] {
  const query = normalizeSearchText(rawQuery);
  if (!query) return [];

  const results: BookSearchResult[] = [];
  for (const book of books) {
    if (bookSlug && book.slug !== bookSlug) continue;
    for (const section of book.sections) {
      const haystack = normalizeSearchText(`${section.title} ${section.text}`);
      const index = haystack.indexOf(query);
      if (index === -1) continue;
      results.push({
        key: `${book.slug}:${section.id}`,
        book,
        section,
        snippet: makeSnippet(section.text, Math.min(index, section.text.length), query.length),
      });
      if (results.length >= limit) return results;
    }
  }
  return results;
}

export function getSectionSummary(section: BookSection, maxLength = 130): string {
  const clean = section.text.replace(/\s+/g, ' ').trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength).trimEnd()}…` : clean;
}

export function getBookProgressLabel(book: Book): string {
  return `${book.sectionCount} ${book.sectionCount === 1 ? 'topic' : 'topics'}`;
}
