# Seerat library — Mobile

A standalone Expo app with one shared reader and two brands. `seerat-e-mustafa` includes the same five editions as the web app; `trust-in-allah` is scaffolded and waiting for its source DB. See [BRANDS.md](./BRANDS.md) for brand selection, assets, and build commands.

The Seerat e Mustafa brand includes:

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

Book data is generated from the web app's JSON sources into `brands/seerat-e-mustafa/assets/data/`. App icons and the Seerate Mustafa cover are copied from the web app's `public/` folder into the selected brand's assets.

```bash
npm run prepare-content
```

This regenerates `brands/seerat-e-mustafa/content/books.generated.ts`. Internal PDF and printed-page metadata is intentionally excluded.

## Development

```bash
npm install
npm start
npm run project:start -- trust-in-allah
```

## Checks

```bash
npm run typecheck
npm run lint
APP_PROJECT_ID=seerat-e-mustafa EXPO_PUBLIC_PROJECT_ID=seerat-e-mustafa npx expo export --platform web --output-dir dist/seerat-e-mustafa
APP_PROJECT_ID=trust-in-allah EXPO_PUBLIC_PROJECT_ID=trust-in-allah npx expo export --platform web --output-dir dist/trust-in-allah
```
