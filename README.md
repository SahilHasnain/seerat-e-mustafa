# Seerat e Mustafa

A focused Seerat library built with Next.js. The first edition is **Seerate Mustafa** by Allama Abdul Mustafa Aazmi. The app is designed to grow into a multi-book, multi-language Seerat collection while keeping each book's source wording intact.

## Current sources

- `content/books/seerate-mustafa.json` — complete Roman Urdu Seerat text
- `content/books/shifa-shareef.db` — source DB for four Shifa Shareef editions
- `content/books/shifa-shareef-*.json` — exported English, Roman Urdu, and Urdu editions
- `public/covers/seerate-mustafa.png` — cover art
- `public/icon.png` — app mark and favicon

Regenerate the Shifa Shareef JSON files with:

```bash
python scripts/export-shifa-db.py
```

## Features

- Home page with a featured edition and a searchable, language-filterable library
- One continuous reader per book with no next/previous fragmentation
- Searchable topic contents in a bottom sheet on small screens and a sidebar on larger screens
- Clickable and draggable reading progress on every screen size
- Saved reading position, continue-reading prompt, and adjustable text size, spacing, and page width
- Renderer that preserves the source's block types, runs, links, lists, Arabic text, and ﷺ

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Mobile brand app

The Expo app in [`mobile/`](./mobile/) is a separate brand project with one shared reader. It currently includes `seerat-e-mustafa` and a `trust-in-allah` brand awaiting its source DB. See [`mobile/BRANDS.md`](./mobile/BRANDS.md) for brand selection, assets, storage namespaces, and build commands.

## Checks

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Adding future Seerat books

Place a book JSON file in `content/books/` with a unique `slug`, `title`, and `sections`. Optional fields such as `author`, `language`, `subtitle`, and structured `runs` are supported. If a matching cover exists at `public/covers/<slug>.png`, the library will display it automatically.
