import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FormattedText, { InlineText } from "@/components/formatted-text";
import ReaderExperience from "@/components/reader-experience";
import { getBook, getBooks, getTopics, languageTag, sectionId } from "@/lib/books";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getBooks().map((book) => ({ slug: book.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const book = getBook(slug);
  return { title: book ? book.title : "Book not found" };
}

export default async function BookReader({ params }: Props) {
  const { slug } = await params;
  const book = getBook(slug);
  if (!book) notFound();

  const sections = book.sections ?? [];

  return (
    <ReaderExperience
      slug={book.slug}
      bookTitle={book.title}
      author={book.author}
      language={book.language}
      topics={getTopics(book)}>
      <article className="reader-content" lang={languageTag(book.language)}>
        <div className="reader-intro">
          <p className="eyebrow">A BOOK TO SPEND TIME WITH</p>
          <h1>{book.title}</h1>
          <p className="reader-byline">{book.subtitle ? `${book.subtitle} · ` : ""}{book.author || "A work of Seerat"}</p>
          <div className="reader-edition-status">{book.language || "Islamic literature"} · Complete text</div>
          <div className="reader-rule"><span>۞</span></div>
        </div>

        {sections.map((section, index) => (
          <section id={sectionId(section, index)} className="reader-section" key={sectionId(section, index)}>
            <div className="reader-section-heading">
              <span>{String(section.sectionNo ?? index + 1).padStart(3, "0")}</span>
              <h2>{section.titleRuns?.length ? <InlineText runs={section.titleRuns} /> : section.title || `Section ${index + 1}`}</h2>
            </div>
            {(section.blocks ?? []).map((block, blockIndex) => {
              const hasText = Boolean(block.text?.trim() || block.runs?.length || block.items?.length);
              if (!hasText) return null;

              return (
                <div key={blockIndex} className={`reader-block ${block.blockType === "heading" ? "reader-block-heading" : ""}`}>
                  {block.blockType === "heading" ? (
                    <h3>{block.runs?.length ? <InlineText runs={block.runs} /> : block.text}</h3>
                  ) : block.blockType === "quote" ? (
                    <blockquote className="reader-quote"><FormattedText text={block.text} runs={block.runs} items={block.items} listType={block.listType} /></blockquote>
                  ) : (
                    <FormattedText text={block.text} runs={block.runs} items={block.items} listType={block.listType} />
                  )}
                </div>
              );
            })}
          </section>
        ))}

        {!sections.length && <p className="empty-reader">The text for this book has not been added yet.</p>}

        <div className="reader-end">
          <span>۞</span>
          <p>May this knowledge bring benefit.</p>
          <Link href="/">Return to the Seerat library <span aria-hidden="true">↗</span></Link>
        </div>
      </article>
    </ReaderExperience>
  );
}
