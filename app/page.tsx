import Image from "next/image";
import Link from "next/link";
import ContinueReading from "@/components/continue-reading";
import LibraryBrowser from "@/components/library-browser";
import { getBook, getBookCover, getBooks, getLanguages, getLibraryBooks, getTopics } from "@/lib/books";

export default function Home() {
  const books = getBooks();
  const featured = getBook("seerate-mustafa") ?? books[0];

  if (!featured) {
    return <main className="empty-library-page"><p>No Seerat books have been added yet.</p></main>;
  }

  const featuredCover = getBookCover(featured);
  const libraryBooks = getLibraryBooks();
  const topicCount = books.reduce((total, book) => total + getTopics(book).length, 0);
  const languageCount = getLanguages().length;

  return (
    <main className="home-main">
      <header className="site-header home-header">
        <Link className="brand" href="/">
          <Image className="brand-mark" src="/icon.png" alt="" width={32} height={32} />
          <span>Seerat e Mustafa</span>
        </Link>
        <p className="header-note">A SEERAT LIBRARY</p>
        <Link className="header-link" href="#library"><span aria-hidden="true">⌕</span> Browse books</Link>
      </header>
      <div className="home-header-spacer" />

      <ContinueReading />

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" />BOOKS ON THE LIFE OF THE BELOVED ﷺ</p>
          <h1>Seerat e <em>Mustafa</em></h1>
          <p className="hero-description">
            A quiet place to read the Seerat of the Beloved Messenger ﷺ. Every book keeps its original wording, with clear topics, searchable contents, and reading settings that stay out of the way.
          </p>
          <div className="hero-actions">
            <Link className="primary-link" href={`/books/${featured.slug}`}>Begin reading <span aria-hidden="true">→</span></Link>
            <Link className="text-link" href="#library">See the collection</Link>
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="sun-disc" />
          <div className="arch-outer">
            <div className="arch-inner">
              <div className="hero-cover">
                {featuredCover ? (
                  <Image src={featuredCover} alt="" fill sizes="220px" priority />
                ) : (
                  <span>۞</span>
                )}
              </div>
            </div>
          </div>
          <span className="art-star">✦</span>
          <span className="art-caption">FROM THE SEERAT COLLECTION</span>
        </div>

        <div className="hero-bottom">
          <span>{String(books.length).padStart(2, "0")} BOOKS</span>
          <span>{String(languageCount).padStart(2, "0")} LANGUAGES</span>
          <span>{String(topicCount).padStart(3, "0")} TOPICS</span>
        </div>
      </section>

      <section className="featured-section">
        <div className="featured-art">
          <div className="featured-cover">
            {featuredCover ? (
              <Image src={featuredCover} alt="" fill sizes="180px" />
            ) : (
              <span>۞</span>
            )}
          </div>
          <span className="featured-art-label">FEATURED EDITION</span>
        </div>
        <div className="featured-copy">
          <p className="featured-label">START WITH THIS BOOK</p>
          <h2>{featured.title}</h2>
          <p className="featured-author">{featured.author || "A work of Seerat"}</p>
          <p className="featured-description">
            {featured.language ? `${featured.language} · ` : ""}{featured.subtitle || "A complete Seerat text"} · Read continuously or jump to any topic from the contents.
          </p>
          <Link className="primary-link" href={`/books/${featured.slug}`}>Open the reader <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <LibraryBrowser books={libraryBooks} />

      <footer className="site-footer">
        <Link className="brand" href="/">
          <Image className="brand-mark" src="/icon.png" alt="" width={26} height={26} />
          <span>Seerat e Mustafa</span>
        </Link>
        <p className="footer-note">A dedicated library for the life and character of the Prophet ﷺ.</p>
        <Link href="/#library">Explore the collection <span aria-hidden="true">↗</span></Link>
      </footer>
    </main>
  );
}
