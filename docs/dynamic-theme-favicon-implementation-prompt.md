# Team prompt — theme-controlled favicon studio

Work in `/Users/willy/Documents/Guillermo Lopez Guitar` and implement the feature completely. Do not stop after analysis or diagnosis. Preserve every existing local change and all current site, theme, content, animation, analytics, SEO, deployment, and HostGator behavior unless this prompt explicitly changes it. Never reset or overwrite unrelated work.

## Objective

Turn the existing dynamic `GL` favicon into a configurable section inside Theme Studio. The administrator must be able to choose the favicon’s outer shape, internal guitar figure, and theme-derived color treatment; see the result live at realistic sizes; save it; restore it from theme history; and obtain the same saved favicon on the public site.

The favicon must use a clean, contemporary `GL` monogram in front of a clearly guitar-specific six-string motif. The six strings must always run vertically from top to bottom. Do not use horizontal/diagonal strings, a four-string bass headstock, or an ambiguous bass-guitar silhouette.

## Editor UX

Add section `05 · Favicon` to `src/components/admin/theme-studio.tsx`, styled consistently with the current editor. Do not remove or simplify any existing controls.

Provide four accessible **outer-shape** choices:

1. `circle` — perfectly round (default/recommended).
2. `rounded-square` — square with clearly rounded corners.
3. `square` — straight square with a small safe inset from the canvas edge.
4. `guitar-pick` — a restrained, symmetrical guitar-pick silhouette.

These are container/mask choices, independent from the internal figure and color combination. All artwork, glow, strings, and fields must be clipped cleanly to the selected outer shape, with transparent pixels outside it.

Provide four accessible **internal-figure** choices:

1. `classic-strings` — six subtle vertical guitar strings behind `GL`.
2. `soundhole` — sound-hole/rosette rings with six vertical strings crossing the ring behind `GL`.
3. `fretboard` — six vertical strings with restrained horizontal fret lines behind `GL`.
4. `bridge-strings` — six vertical strings ending in a minimal guitar bridge detail behind `GL`.

All figures must respect each selected outer shape, maintain safe internal margins, and remain recognizable at 16×16 px. Every figure must contain exactly six guitar strings running vertically. At small sizes the strings may simplify in weight/opacity, but not change orientation or count.

## Monogram typography

Replace the current serif/italic `GL` treatment. Use a modern geometric sans-serif monogram with clean construction, medium-to-semi-bold weight, open counters, and no script, italic, vintage, or classical ornamentation. The result should feel contemporary, premium, and musical without resembling a generic app badge.

Do not rely on a visitor having a particular system font installed. For deterministic rendering across the editor, public favicon, browsers, HostGator, screenshots, and crawlers, convert the approved `G` and `L` glyphs to shared SVG path data or use an equivalently deterministic vector monogram. Keep that path/spec in the same shared favicon builder; do not duplicate it in preview and production.

The `GL` must remain the visual priority, with the six vertical strings quieter behind it. Check optical centering and spacing independently for circle, rounded square, square, and guitar-pick containers.

Provide four color-combination choices based only on effective theme roles; do not add manual favicon color inputs:

1. `theme-field` (default/recommended): field=`background`, `GL`=`foreground`, strings=`accentAlt`, detail=`accent`.
2. `accent-hero`: field=`accent`, `GL`=contrast-safe ink against that field, strings=restrained `foreground`, detail=`accentAlt`.
3. `alternate-hero`: field=`accentAlt`, `GL`=contrast-safe ink against that field, strings=restrained `foreground`, detail=`accent`.
4. `dual-halo`: field=`background`, `GL`=`foreground`, strings=`accentAlt`, restrained halo/detail=`accent` + `accentAlt`.

Each choice must show a thumbnail, name, visible keyboard focus, and `aria-pressed` selected state. Touch targets must be at least 44 px, and selection cannot be communicated by color alone.

Include one live workbench showing a **single favicon**, not separate dark and light favicon variants:

- a large 96–128 px favicon;
- realistic browser-tab samples at 16 px and 32 px;
- one preview that follows the Theme Studio mode currently being edited;
- immediate updates when outer shape, internal figure, color combination, background, accent, alternate accent, contrast policy, or the active dark/light theme mode changes—no save required.

There must be only one persisted outer-shape selection, one internal-figure selection, and one color-combination selection for the whole site. Do not add separate `darkFavicon`/`lightFavicon` settings, separate mode-specific selectors, or side-by-side dark/light favicon cards. The same saved favicon configuration is used in both modes; only its resolved theme-role colors update when the site changes mode.

Use draft/saved semantics correctly: the editor preview uses the current draft; the public page and actual public favicon use only saved configuration. Saving must update the actual favicon without a manual reload.

## Data model and persistence

Add typed, backward-compatible settings to `SiteTheme`, for example:

```ts
type ThemeFaviconFigure =
  | "classic-strings"
  | "soundhole"
  | "fretboard"
  | "bridge-strings";

type ThemeFaviconShape =
  | "circle"
  | "rounded-square"
  | "square"
  | "guitar-pick";

type ThemeFaviconColorScheme =
  | "theme-field"
  | "accent-hero"
  | "alternate-hero"
  | "dual-halo";

type ThemeFaviconSettings = {
  shape: ThemeFaviconShape;
  figure: ThemeFaviconFigure;
  colorScheme: ThemeFaviconColorScheme;
};
```

Legacy, missing, or malformed content must normalize to `circle` + `classic-strings` + `theme-field` without breaking rendering.

Persist all three fields through every existing path:

- theme normalization and storage normalization;
- draft serialization and admin save payload;
- HostGator/PHP validation, persistence, and public content response;
- defaults, stock theme, and `data/site-content.json`;
- reload after save;
- theme history snapshots;
- restore revision and restore stock theme;
- production/static serialization and release ZIP.

Restoring a theme revision must restore the outer shape, internal figure, and color combination as part of the same revision.

## Shared rendering architecture

Refactor `src/lib/theme-favicon.ts` so one pure builder/specification path owns all geometry and palette mapping. Theme Studio previews and the public favicon controller must consume that same implementation. Do not maintain separate SVG strings, figure geometry, or color-role maps for admin and production.

A suitable API is:

```ts
buildThemeFavicon({
  settings,
  effectiveTheme,
}): { svg: string; dataUrl: string; palette: ResolvedFaviconPalette };
```

A shared intermediate primitive/spec model is acceptable if the React preview needs structured output, but there must be one source of truth.

Use the normalized **effective palette for the currently active site mode**, including contrast corrections, not raw saved strings. Resolve and validate every color before placing it in SVG/Canvas/DOM `fill`, `stroke`, gradients, or data URLs. No `var(...)`, `currentColor`, empty/malformed value, `url(...)`, or executable string may reach a renderer. Reuse the existing contrast and normalization utilities with safe fallbacks.

For the two hero schemes, calculate `GL` against the actual icon field and satisfy the active contrast policy where possible. Keep the mark legible at 16 px.

Switching dark/light mode must recolor the same figure and color-scheme selection from the newly active effective palette. It must not select or persist a second favicon. Keep exactly one dynamic `<link rel="icon">`; do not leak URLs or create duplicate links. Preserve the existing theme-change event, mutation observation, `storage`, `pageshow`, stylesheet-load behavior, and Apple touch icon support.

Keep a crawlable saved fallback, using the currently saved outer shape, for first paint, bookmarks, JavaScript-disabled browsers, and search-engine favicon crawlers. It must track the saved configuration through the HostGator build/save architecture without introducing independent artwork or palette logic. Add versioning/revalidation so Google and browser caches can eventually refresh after a saved change.

## Actual architecture to trace

At minimum inspect and update the paths that truly require changes:

- `src/lib/types.ts`
- `src/lib/theme-favicon.ts`
- `src/lib/theme-contrast.ts`
- `src/lib/theme-payload.ts`
- `src/lib/theme-history.ts`
- `src/lib/theme-stock.ts`
- `src/lib/content-normalizer.ts`
- `src/lib/default-content.ts`
- `src/components/ui/dynamic-theme-favicon.tsx`
- `src/components/admin/theme-studio.tsx`
- `src/components/admin/live-theme-preview.tsx` and/or a focused favicon preview component
- `src/components/admin/admin-dashboard.module.scss`
- `src/app/layout.tsx`
- `src/app/icon.svg`
- `src/app/apple-icon.png`
- `data/site-content.json`
- `src/lib/hostgator-api.ts`
- `hostgator/api/src/ContentRepository.php`
- `hostgator/api/src/ThemeStylesheet.php`
- HostGator artifact validation/release scripts
- `tests/theme-favicon.test.ts`
- `tests/theme-system.test.ts`
- HostGator contract and release tests

Do not assume this list is exhaustive. Trace save, normalize, restore, runtime public content, first-paint/static fallback, and release paths end to end. Keep TypeScript and PHP normalization in parity.

## Required tests

Add behavioral coverage, not only source-regex checks:

1. Every outer shape produces the documented geometry and clips all artwork correctly, with transparent pixels outside the selected shape.
2. Every figure contains exactly six top-to-bottom vertical strings and places the modern `GL` vector monogram in front.
3. Every color scheme maps the documented roles from whichever effective mode is active, while retaining the same shape, figure, and scheme selection.
4. All 64 shape × figure × scheme combinations produce valid renderable output.
5. No unresolved/invalid CSS color reaches SVG or Canvas drawing attributes.
6. Admin preview and public controller consume the same builder/spec path.
7. Shape, figure, scheme, and theme-color changes update the large and tab-size previews immediately.
8. Dark/light switching recolors the same configured favicon correctly and never exposes or persists separate mode-specific selections.
9. Normalize → serialize → save → reload preserves all three settings.
10. Legacy and malformed content receives stable defaults.
11. Theme history and restoration preserve and reapply all three fields.
12. Unsaved admin changes do not alter the public favicon; saving does, without reload.
13. In a real browser, change/save in admin, open/reload the homepage, decode or inspect the active `<link rel="icon">`, and confirm it matches the shared builder and effective saved colors.
14. Render the same configured favicon at 16×16 and 32×32 under each active mode with a browser/Canvas-level pixel assertion: output is non-empty, uses the selected silhouette, keeps all six strings vertical, keeps the modern monogram legible, and stays inside the safe area. Use image comparison with reasonable tolerance where useful.
15. Exactly one dynamic favicon exists, with no hydration or console errors.
16. The HostGator artifact contains the crawlable fallback and persisted settings while preserving protected server files.

## Verification and delivery

Run and pass:

```bash
npm test
npm run lint
npm run build
bash scripts/hostgator/test.sh --integration
npm run release
```

If Docker/MySQL is unavailable, document the integration-test skip honestly; do not claim it passed. Run the built site locally and manually verify that the single Theme Studio preview and the saved public favicon keep the same configuration while following the active site mode.

Generate a fresh validated `hostgator-site.zip`, ready to extract from the HostGator account home directory without overwriting:

- `public_html/api/config.local.php`
- `public_html/uploads/`
- `public_html/.well-known/`

Report the local preview URL, exact verification results, and absolute ZIP path only after all work is complete.

Do not stop after diagnosing a partial mismatch. Implement, test, build, run locally, and package the verified result.
