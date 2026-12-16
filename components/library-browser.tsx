"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { LibraryBook } from "@/lib/books";

type Props = { books: LibraryBook[] };

export default function LibraryBrowser({ books }: Props) {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("All languages");

  const languages = useMemo(() => {
    const values = new Set(books.map((book) => book.language));
    return ["All languages", ...[...values].sort((a, b) => a.localeCompare(b))];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const term = query.trim().toLowerCase();
    return books.filter((book) => {
      const matchesLanguage = language === "All languages" || book.language === language;
      const matchesTerm = !term || [book.title, book.author, book.description].some((value) => value.toLowerCase().includes(term));
      return matchesLanguage && matchesTerm;
    });
  }, [books, language, query]);

  const hasFilters = query.trim().length > 0 || language !== "All languages";

  return (
    <section className="collection-section" id="library">
      <div className="section-heading">
        <div>
          <p className="eyebrow">THE COLLECTION</p>
          <h2>Seerat books for the <em>journey</em></h2>
        </div>
        <span className="book-count">{String(filteredBooks.length).padStart(2, "0")}<span>BOOKS</span></span>
      </div>

      <div className="library-filters">
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, author, or subject"
            aria-label="Search the library"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>×</button>
          )}
        </label>
        <label className="language-filter">
          <span className="sr-only">Filter by language</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            {languages.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>

      {filteredBooks.length ? (
        <div className="book-grid">
          {filteredBooks.map((book, index) => (
            <Link className="book-card" href={`/books/${book.slug}`} key={book.slug}>
              <div className="book-card-art">
                {book.cover ? (
                  <Image className="book-cover" src={book.cover} alt="" fill sizes="(max-width: 760px) 45vw, 220px" />
                ) : (
                  <div className={`book-mark book-mark-${index % 5}`}><span>۞</span></div>
                )}
                <span className="card-open" aria-hidden="true">↗</span>
                <span className="book-language">{book.language}</span>
              </div>
              <div className="book-card-info">
                <div className="min-w-0">
                  <h3>{book.title}</h3>
                  <p>{book.author}</p>
                </div>
                <span className="card-arrow" aria-hidden="true">→</span>
              </div>
              <p className="book-description">{book.description}</p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-library">
          <p>No books match this search.</p>
          {hasFilters && <button type="button" onClick={() => { setQuery(""); setLanguage("All languages"); }}>Clear filters</button>}
        </div>
      )}
    </section>
  );
}
