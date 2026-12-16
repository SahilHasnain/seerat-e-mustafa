# Seerat e Mustafa — Mobile

A standalone Expo app for the Seerat library. It includes the same five editions as the web app:

- Seerate Mustafa (Roman Urdu)
- Shifa Shareef — English Translation
- Shifa Shareef (Roman Urdu)
- Shifa Shareef Urdu, Vol. 1
- Shifa Shareef Urdu, Vol. 2

## Features

- Continuous topic-based reading with no next/previous buttons
- Clickable and draggable progress bar saved per book
- Searchable contents sheet and library-wide search with a book filter
- Bookmarks, continue-reading, and saved text settings
- RTL reading for the Urdu editions
- Original book wording preserved, including Arabic text and ﷺ

## Assets and content

Book data is generated from the web app's JSON sources into `assets/data/`. App icons and the Seerate Mustafa cover are copied from the web app's `public/` folder.

```bash
npm run prepare-content
```

This copies the assets and regenerates `src/data/books.generated.ts`. Internal PDF and printed-page metadata is intentionally excluded.

## Development

```bash
npm install
npm start
```

## Checks

```bash
npm run typecheck
npm run lint
npx expo export --platform web
```
