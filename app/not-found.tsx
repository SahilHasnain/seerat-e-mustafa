import Link from "next/link";

export default function NotFound() {
  return (
    <main className="empty-library-page">
      <div className="not-found-panel">
        <p className="eyebrow">NOT IN THIS COLLECTION</p>
        <h1>This book was not found.</h1>
        <p>It may not have been added to the Seerat library yet.</p>
        <Link className="primary-link" href="/">Back to the library <span aria-hidden="true">→</span></Link>
      </div>
    </main>
  );
}
