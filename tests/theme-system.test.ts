import assert from "node:assert/strict";
import test from "node:test";
import { defaultContent } from "../src/lib/default-content";
import {
  mergeThemeIntoContentDocument,
  mergeThemeIntoContent,
  normalizeSiteContent
} from "../src/lib/content";
import {
  buildThemeHistory,
  normalizeThemeHistory,
  restoreThemeFromHistory
} from "../src/lib/theme-history";
import { buildPreviewThemeMapping } from "../src/lib/preview-theme";
import {
  DEFAULT_SITE_THEME,
  contrastRatio,
  normalizeSiteTheme,
  normalizeThemeForStorage,
  sanitizeWallpaperUrl
} from "../src/lib/theme-contrast";
import { serializeThemeDraft } from "../src/lib/theme-payload";
import type { SiteTheme, ThemeContrastMode } from "../src/lib/types";

function withAccent(theme: SiteTheme, accent: string): SiteTheme {
  return { ...theme, accent };
}

test("normalization keeps raw colors separate and clamps numeric controls", () => {
  const stored = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    accent: "#111111",
    background: "#111111",
    surface: {
      wallpaperVisibility: 500,
      surfaceVisibility: -50,
      strongScrim: Number.NaN,
      mediumScrim: 33,
      borderRadius: 100,
      borderWidth: -2,
      blurStrength: 70
    }
  });
  const effective = normalizeSiteTheme(stored);

  assert.equal(stored.accent, "#111111");
  assert.notEqual(effective.accent, stored.accent);
  assert.deepEqual(stored.surface, {
    wallpaperVisibility: 100,
    surfaceVisibility: 0,
    strongScrim: 84,
    mediumScrim: 33,
    borderRadius: 40,
    borderWidth: 0,
    blurStrength: 40
  });
});

test("old and malformed content loads through defaults without losing copy", () => {
  const old = normalizeSiteContent({
    siteTitle: "Legacy title",
    theme: {
      accent: "#abc",
      background: "#111",
      light: { background: "#fff" }
    },
    themeHistory: [
      null,
      { id: "", savedAt: "bad", theme: {} },
      {
        id: "valid",
        savedAt: "2026-01-02T03:04:05.000Z",
        theme: DEFAULT_SITE_THEME
      }
    ]
  });

  assert.equal(old.siteTitle, "Legacy title");
  assert.equal(old.theme.accent, "#aabbcc");
  assert.equal(old.theme.surface.borderRadius, 22);
  assert.equal(old.themeHistory?.length, 1);
  assert.equal(old.services.length, defaultContent.services.length);
});

test("history retains exactly three previous distinct themes", () => {
  const a = normalizeThemeForStorage(DEFAULT_SITE_THEME);
  const b = withAccent(a, "#b65c3a");
  const c = withAccent(a, "#2a7f73");
  const d = withAccent(a, "#6f58a8");
  const e = withAccent(a, "#9d6c13");
  let history = buildThemeHistory([], a, b, "2026-01-01T00:00:01.000Z");
  history = buildThemeHistory(history, b, c, "2026-01-01T00:00:02.000Z");
  history = buildThemeHistory(history, c, d, "2026-01-01T00:00:03.000Z");
  history = buildThemeHistory(history, d, e, "2026-01-01T00:00:04.000Z");

  assert.equal(history.length, 3);
  assert.deepEqual(history.map((entry) => entry.theme.accent), [d.accent, c.accent, b.accent]);
  assert.ok(history.every((entry) => entry.id && entry.savedAt.endsWith("Z")));

  const unchanged = buildThemeHistory(history, e, e, "2026-01-01T00:00:05.000Z");
  assert.deepEqual(unchanged, history);
});

test("restoring a revision first backs up the current theme", () => {
  const a = normalizeThemeForStorage(DEFAULT_SITE_THEME);
  const b = withAccent(a, "#b65c3a");
  const c = withAccent(a, "#2a7f73");
  const d = withAccent(a, "#6f58a8");
  let history = buildThemeHistory([], a, b, "2026-01-01T00:00:01.000Z");
  history = buildThemeHistory(history, b, c, "2026-01-01T00:00:02.000Z");
  history = buildThemeHistory(history, c, d, "2026-01-01T00:00:03.000Z");
  const target = history[1];
  const restored = restoreThemeFromHistory(
    d,
    history,
    target.id,
    "2026-01-01T00:00:04.000Z"
  );

  assert.ok(restored);
  assert.equal(restored.theme.accent, target.theme.accent);
  assert.equal(restored.themeHistory[0].theme.accent, d.accent);
  assert.equal(restored.themeHistory.length, 3);
});

test("malformed and duplicate revisions are ignored safely", () => {
  const revisions = normalizeThemeHistory([
    { id: "one", savedAt: "2026-01-01T00:00:00.000Z", theme: DEFAULT_SITE_THEME },
    { id: "duplicate", savedAt: "2026-01-02T00:00:00.000Z", theme: DEFAULT_SITE_THEME },
    { id: "bad-date", savedAt: "yesterday", theme: DEFAULT_SITE_THEME },
    { savedAt: "2026-01-03T00:00:00.000Z", theme: DEFAULT_SITE_THEME }
  ]);

  assert.equal(revisions.length, 1);
  assert.equal(revisions[0].id, "one");
});

test("theme-only merges preserve unrelated site content", () => {
  const current = normalizeSiteContent(defaultContent);
  const original = JSON.parse(JSON.stringify(current));
  const nextTheme = withAccent(current.theme, "#b65c3a");
  const merged = mergeThemeIntoContent(current, nextTheme, []);

  assert.equal(merged.theme.accent, "#b65c3a");
  assert.deepEqual(merged.services, original.services);
  assert.deepEqual(merged.gallery, original.gallery);
  assert.deepEqual(merged.testimonials, original.testimonials);
  assert.deepEqual(merged.locales, original.locales);
  assert.deepEqual(merged.seo, original.seo);
  assert.deepEqual(merged.socialLinks, original.socialLinks);
  assert.equal(merged.contactEmail, original.contactEmail);
});

test("raw theme persistence changes no unrelated legacy fields", () => {
  const legacy: Record<string, unknown> = {
    heroTitle: "Keep this exact copy",
    locales: { es: { heroTitle: "Conservar exactamente" } },
    customLegacyField: { nested: true },
    theme: { accent: "#123456" }
  };
  const merged = mergeThemeIntoContentDocument(
    legacy,
    DEFAULT_SITE_THEME,
    []
  );
  const legacyUnrelated = { ...legacy };
  const mergedUnrelated = { ...merged };
  delete legacyUnrelated.theme;
  delete legacyUnrelated.themeHistory;
  delete mergedUnrelated.theme;
  delete mergedUnrelated.themeHistory;

  assert.deepEqual(mergedUnrelated, legacyUnrelated);
});

test("representative rendered roles meet contrast guarantees in both modes", () => {
  const modes: ThemeContrastMode[] = ["soft", "balanced", "high", "editorial"];

  for (const contrast of modes) {
    const normalized = normalizeSiteTheme({
      ...DEFAULT_SITE_THEME,
      accent: "#111111",
      accentAlt: "#121212",
      background: "#111111",
      contrast,
      light: {
        ...DEFAULT_SITE_THEME.light,
        accent: "#fefefe",
        accentAlt: "#ffffff",
        background: "#fefefe",
        contrast
      }
    });

    for (const palette of [normalized, normalized.light]) {
      assert.ok(contrastRatio(palette.foreground, palette.background) >= 4.5);
      assert.ok(contrastRatio(palette.muted, palette.background) >= 4.5);
      assert.ok(contrastRatio(palette.foreground, palette.panel) >= 4.5);
      assert.ok(contrastRatio(palette.foreground, palette.panelStrong) >= 4.5);
      assert.ok(contrastRatio(palette.ink, palette.accent) >= 4.5);
      assert.ok(contrastRatio(palette.accent, palette.background) >= 3);
      assert.ok(contrastRatio(palette.accentAlt, palette.background) >= 3);
      assert.ok(contrastRatio(palette.line, palette.background) >= 3);
    }
  }
});

test("preview mappings expose every control for all three device consumers", () => {
  const theme = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    accent: "#b65c3a",
    light: { ...DEFAULT_SITE_THEME.light, accent: "#245c78" },
    backgroundImage: "/events/stage1.jpg",
    surface: {
      wallpaperVisibility: 61,
      surfaceVisibility: 37,
      strongScrim: 91,
      mediumScrim: 52,
      borderRadius: 31,
      borderWidth: 3,
      blurStrength: 24
    }
  });
  const dark = buildPreviewThemeMapping(theme, "dark");
  const light = buildPreviewThemeMapping(theme, "light");

  assert.equal(dark.wallpaper, "/events/stage1.jpg");
  assert.equal(dark.wallpaperVisibility, 61);
  assert.equal(dark.surfaceVisibility, 37);
  assert.equal(dark.strongScrim, 91);
  assert.equal(dark.mediumScrim, 52);
  assert.equal(dark.borderRadius, 31);
  assert.equal(dark.borderWidth, 3);
  assert.equal(dark.blurStrength, 24);
  assert.notEqual(dark.accent, light.accent);
});

test("save payload serialization uses the latest normalized draft", () => {
  const latest = {
    ...DEFAULT_SITE_THEME,
    accent: "#b65c3a",
    surface: { ...DEFAULT_SITE_THEME.surface, borderRadius: 34 }
  };
  const payload = JSON.parse(serializeThemeDraft(latest)) as SiteTheme;

  assert.equal(payload.accent, "#b65c3a");
  assert.equal(payload.surface.borderRadius, 34);
});

test("wallpaper URLs require a local asset or secure remote source", () => {
  assert.equal(sanitizeWallpaperUrl("/events/stage1.jpg"), "/events/stage1.jpg");
  assert.equal(
    sanitizeWallpaperUrl("https://images.example.com/stage.jpg"),
    "https://images.example.com/stage.jpg"
  );
  assert.equal(sanitizeWallpaperUrl("http://images.example.com/stage.jpg"), "");
  assert.equal(sanitizeWallpaperUrl("//images.example.com/stage.jpg"), "");
});
