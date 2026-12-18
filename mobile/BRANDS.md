# Brands

The Expo app uses one shared codebase and one shared reading experience. A brand is selected at build/start time with `APP_PROJECT_ID`.

## Current brands

| ID | App name | Android package | EAS project ID | Content |
| --- | --- | --- | --- | --- |
| `seerat-e-mustafa` | Seerat e Mustafa | _unset_ | _unset_ | 5 editions from the Seerat library |
| `trust-in-allah` | Trust in Allah | _unset_ | _unset_ | Tawakkul: The Missing Peace in the Journey of Life |
| `qalam-e-raza-ke-shahkar` | Qalam e Raza Ke Shahkar | _unset_ | _unset_ | Al Amnu wal Ula, Addawlatul Makkiyyah |

## Layout

```text
brands/
  index.js                       # discovers brand.config.js files
  <brand-id>/
    brand.json                   # identity, assets, colors, copy, storage namespace
    brand.config.js              # CommonJS shim used by build tooling
    assets/
      images/                    # icon, splash, adaptive icons, book covers
      expo.icon/                 # iOS icon
      data/                      # exported source book JSON files
    content/
      books.generated.ts         # complete book list in the shared source model
```

`app.config.js` reads the selected brand and embeds it in `expo.extra.brand`, along with `extra.projectId` and `extra.projectIds`. It also sets `EXPO_PUBLIC_PROJECT_ID`, which statically rendered web routes use to pick the brand before `expo-constants` is available.

`src/lib/brand.ts` exposes `projectId`, `projectIds`, and `brand`. `src/lib/content.ts` selects the brand's book catalog. `src/constants/theme.ts` builds the palette from the brand, and `src/lib/storage.ts` prefixes AsyncStorage keys with the brand storage namespace.

## Commands

```bash
npm start                                    # default brand (seerat-e-mustafa)
npm run project:start -- trust-in-allah      # explicit brand
npm run project:start -- qalam-e-raza-ke-shahkar
npm run project:config -- trust-in-allah     # resolved config
npm run project:build -- seerat-e-mustafa --platform android --profile production
```

For direct Expo commands, set both variables:

```bash
APP_PROJECT_ID=trust-in-allah EXPO_PUBLIC_PROJECT_ID=trust-in-allah npx expo start
```

The `project:*` scripts set these for you.

## Storage namespaces

- `seerat-e-mustafa`: `seerat-e-mustafa`
- `trust-in-allah`: `trust-in-allah`

Keys are `<namespace>:settings`, `<namespace>:progress`, `<namespace>:last-read`, and `<namespace>:bookmarks`. Saved reading state stays separate between brands.

## CI checks

- `.github/workflows/validate-mobile-projects.yml` runs on pull requests and pushes to `main`. It discovers every brand from `mobile/brands/`, checks that each brand is wired into `src/lib/brand.ts` and `src/lib/content.ts`, and resolves each Expo config with the correct `APP_PROJECT_ID`.
- `.github/workflows/android-ci.yml` accepts a `project_id` input (`all` builds every brand in parallel). Pull-request and push builds use `seerat-e-mustafa`. Set `app.packageId` in `brands/<id>/brand.json` before building that brand in CI.
- Production Android builds upload an AAB artifact. Google Play upload only runs when `deploy_to_play` is selected, and uses the selected brand's `app.packageId`.

## Adding more Trust in Allah books

Add source exports into `brands/trust-in-allah/assets/data/` using the same `SourceBook` shape as the existing JSON file, then update `brands/trust-in-allah/content/books.generated.ts` to import them. Set the brand's `app.packageId` and `app.easProjectId` in `brands/trust-in-allah/brand.json` before building a store app.
