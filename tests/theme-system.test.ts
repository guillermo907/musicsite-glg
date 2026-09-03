import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { defaultContent } from "../src/lib/default-content";
import {
  buildWhatsAppContactUrl,
  DEFAULT_WHATSAPP_URL,
  hasConfiguredBusinessEmail,
  normalizeWhatsAppUrl
} from "../src/lib/contact";
import {
  getSiteContent,
  mergeThemeIntoContentDocument,
  mergeThemeIntoContent,
  normalizeSiteContent,
  saveSiteContent
} from "../src/lib/content";
import {
  buildThemeHistory,
  normalizeThemeHistory,
  restoreStockTheme,
  restoreThemeFromHistory
} from "../src/lib/theme-history";
import { STOCK_SITE_THEME } from "../src/lib/theme-stock";
import {
  buildHomeViewModel,
  getLocalizedSiteCopy,
  updateLocalizedSiteCopy
} from "../src/lib/home-view-model";
import {
  buildPreviewThemeMapping,
  buildPreviewThemeStyle
} from "../src/lib/preview-theme";
import {
  DEFAULT_SITE_THEME,
  contrastRatio,
  getThemeContrastPolicy,
  normalizeDecorativeShapes,
  normalizeSiteTheme,
  normalizeThemeForStorage,
  sanitizeWallpaperUrl,
  themeCssVariables
} from "../src/lib/theme-contrast";
import { serializeThemeDraft } from "../src/lib/theme-payload";
import {
  buildDecorativeShapePalette,
  isResolvedCanvasColor,
  paintVirtuosoRay
} from "../src/lib/decorative-shape-palette";
import {
  getVideoContextLinks,
  getYouTubeEmbedUrl,
  getYouTubeStartSeconds,
  getYouTubeVideoId,
  isSafeMp4Url
} from "../src/lib/video";
import type {
  DecorativeShapePreset,
  SiteTheme,
  ThemeContrastMode
} from "../src/lib/types";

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
      adminBorderWidth: 99,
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
    adminBorderWidth: 6,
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
  assert.equal(old.theme.surface.adminBorderWidth, 1);
  assert.equal(old.theme.decorativeShapes.preset, "radiance");
  assert.equal(old.themeHistory?.length, 1);
  assert.equal(old.services.length, defaultContent.services.length);
});

test("decorative settings default to Radiance and clamp malformed saved values", () => {
  assert.deepEqual(normalizeDecorativeShapes(undefined), {
    preset: "radiance",
    primaryColor: "#ff5c35",
    secondaryColor: "#36e6d1",
    intensity: 72,
    useThemePalette: true,
    animated: true,
    angle: "bottom-center"
  });

  assert.deepEqual(
    normalizeDecorativeShapes({
      preset: "unknown",
      primaryColor: "invalid",
      secondaryColor: "invalid",
      intensity: 150
    }),
    {
      preset: "radiance",
      primaryColor: "#ff5c35",
      secondaryColor: "#36e6d1",
      intensity: 100,
      useThemePalette: true,
      animated: true,
      angle: "bottom-center"
    }
  );
});

test("all five decorative presets survive save serialization and reload", () => {
  for (const preset of [
    "fretwork",
    "radiance",
    "refraction",
    "strata",
    "silk",
    "polyphony",
    "tremolo",
    "virtuoso"
  ] as const) {
    const draft = {
      ...DEFAULT_SITE_THEME,
      decorativeShapes: {
        preset,
        primaryColor: "#b65c3a",
        secondaryColor: "#2a7f73",
        intensity: 47
      }
    };
    const payload = JSON.parse(serializeThemeDraft(draft)) as SiteTheme;
    const reloaded = normalizeSiteContent({ ...defaultContent, theme: payload });

    assert.equal(reloaded.theme.decorativeShapes.preset, preset);
    assert.equal(reloaded.theme.decorativeShapes.primaryColor, "#b65c3a");
    assert.equal(reloaded.theme.decorativeShapes.secondaryColor, "#2a7f73");
    assert.equal(reloaded.theme.decorativeShapes.intensity, 47);
  }
});

test("retired shape settings migrate safely without losing their colors", () => {
  assert.deepEqual(
    normalizeDecorativeShapes({
      preset: "orbit",
      primaryColor: "#b65c3a",
      secondaryColor: "#2a7f73",
      intensity: 63
    }),
    {
      preset: "silk",
      primaryColor: "#b65c3a",
      secondaryColor: "#2a7f73",
      intensity: 63,
      useThemePalette: true,
      animated: true,
      angle: "bottom-center"
    }
  );

  for (const [legacy, expected] of [
    ["natural", "silk"],
    ["cadence", "strata"],
    ["harmonics", "strata"]
  ] as const) {
    assert.equal(normalizeDecorativeShapes({ preset: legacy }).preset, expected);
  }
});

test("decorative and border settings persist through the real file save pipeline", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-theme-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  try {
    for (const preset of [
      "fretwork",
      "radiance",
      "refraction",
      "strata",
      "silk",
      "polyphony",
      "tremolo",
      "virtuoso"
    ] as const) {
      await saveSiteContent({
        ...defaultContent,
        theme: {
          ...DEFAULT_SITE_THEME,
          surface: {
            ...DEFAULT_SITE_THEME.surface,
            borderWidth: 0,
            adminBorderWidth: 4
          },
          decorativeShapes: {
            preset,
            primaryColor: "#a14c32",
            secondaryColor: "#24766b",
            intensity: 38,
            useThemePalette: false
          }
        }
      });
      const reloaded = await getSiteContent();

      assert.equal(reloaded.theme.surface.borderWidth, 0);
      assert.equal(reloaded.theme.surface.adminBorderWidth, 4);
      assert.deepEqual(reloaded.theme.decorativeShapes, {
        preset,
        primaryColor: "#a14c32",
        secondaryColor: "#24766b",
        intensity: 38,
        useThemePalette: false,
        animated: true,
        angle: "bottom-center"
      });
    }
  } finally {
    if (previousPath === undefined) {
      delete process.env.SITE_CONTENT_FILE;
    } else {
      process.env.SITE_CONTENT_FILE = previousPath;
    }
    await rm(directory, { recursive: true, force: true });
  }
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

test("theme history and restoration preserve the theme-color selection", () => {
  const included = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    decorativeShapes: {
      ...DEFAULT_SITE_THEME.decorativeShapes,
      useThemePalette: true
    }
  });
  const excluded = normalizeThemeForStorage({
    ...included,
    decorativeShapes: {
      ...included.decorativeShapes,
      useThemePalette: false
    }
  });
  const history = buildThemeHistory(
    [],
    included,
    excluded,
    "2026-01-01T00:00:01.000Z"
  );
  const restored = restoreThemeFromHistory(
    excluded,
    history,
    history[0].id,
    "2026-01-01T00:00:02.000Z"
  );

  assert.ok(restored);
  assert.equal(restored.theme.decorativeShapes.useThemePalette, true);
  assert.equal(
    restored.themeHistory[0].theme.decorativeShapes.useThemePalette,
    false
  );
});

test("stock theme is a normalized immutable copy of the approved production baseline", () => {
  assert.deepEqual(STOCK_SITE_THEME, normalizeThemeForStorage({
    accent: "#f9692f",
    accentAlt: "#fcba4f",
    background: "#2f2323",
    backgroundImage: "/theme/stock-production-wallpaper.webp",
    contrast: "soft",
    surface: {
      wallpaperVisibility: 56,
      surfaceVisibility: 42,
      strongScrim: 84,
      mediumScrim: 58,
      borderRadius: 22,
      borderWidth: 0,
      adminBorderWidth: 1,
      blurStrength: 14
    },
    decorativeShapes: {
      preset: "fretwork",
      primaryColor: "#ff5c35",
      secondaryColor: "#b837e6",
      intensity: 70
    },
    light: {
      accent: "#c63d06",
      accentAlt: "#0ea080",
      background: "#f7f4f3",
      backgroundImage: "/theme/stock-production-wallpaper.webp",
      contrast: "editorial"
    }
  }));
  assert.ok(Object.isFrozen(STOCK_SITE_THEME));
  assert.ok(Object.isFrozen(STOCK_SITE_THEME.surface));
  assert.ok(Object.isFrozen(STOCK_SITE_THEME.decorativeShapes));
  assert.ok(Object.isFrozen(STOCK_SITE_THEME.light));
  assert.ok(
    statSync(
      new URL("../public/theme/stock-production-wallpaper.webp", import.meta.url)
    ).size > 10_000
  );
});

test("restoring stock backs up a distinct current theme without consuming an extra slot", () => {
  const current = {
    ...normalizeThemeForStorage(STOCK_SITE_THEME),
    accent: "#2a7f73"
  };
  const older = withAccent(current, "#6f58a8");
  const oldest = withAccent(current, "#9d6c13");
  const history = [
    { id: "older", savedAt: "2026-01-01T00:00:02.000Z", theme: older },
    { id: "oldest", savedAt: "2026-01-01T00:00:01.000Z", theme: oldest }
  ];
  const restored = restoreStockTheme(
    current,
    history,
    "2026-01-01T00:00:03.000Z"
  );

  assert.equal(restored.unchanged, false);
  assert.deepEqual(restored.theme, STOCK_SITE_THEME);
  assert.equal(restored.themeHistory.length, 3);
  assert.equal(restored.themeHistory[0].theme.accent, current.accent);
  assert.deepEqual(restored.themeHistory.slice(1).map((revision) => revision.id), [
    "older",
    "oldest"
  ]);
});

test("restoring an already active stock theme does not create duplicate backups", () => {
  const backup = withAccent(normalizeThemeForStorage(STOCK_SITE_THEME), "#2a7f73");
  const history = [
    { id: "backup", savedAt: "2026-01-01T00:00:01.000Z", theme: backup }
  ];
  const restored = restoreStockTheme(
    STOCK_SITE_THEME,
    history,
    "2026-01-01T00:00:02.000Z"
  );

  assert.equal(restored.unchanged, true);
  assert.deepEqual(restored.themeHistory, history);
});

test("stock theme and its replaced-theme backup survive save and reload", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-stock-theme-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  try {
    const current = normalizeSiteContent({
      ...defaultContent,
      theme: withAccent(normalizeThemeForStorage(STOCK_SITE_THEME), "#2a7f73")
    });
    const restored = restoreStockTheme(
      current.theme,
      current.themeHistory,
      "2026-01-01T00:00:01.000Z"
    );

    await saveSiteContent({
      ...current,
      theme: restored.theme,
      themeHistory: restored.themeHistory
    });
    const reloaded = await getSiteContent();

    assert.deepEqual(reloaded.theme, STOCK_SITE_THEME);
    assert.equal(reloaded.themeHistory?.length, 1);
    assert.equal(reloaded.themeHistory?.[0].theme.accent, "#2a7f73");
  } finally {
    if (previousPath === undefined) {
      delete process.env.SITE_CONTENT_FILE;
    } else {
      process.env.SITE_CONTENT_FILE = previousPath;
    }
    await rm(directory, { recursive: true, force: true });
  }
});

test("stock restoration is an authenticated server-owned action", () => {
  const applicationSource = readFileSync(
    new URL("../hostgator/api/src/Application.php", import.meta.url),
    "utf8"
  );
  const stockAction = applicationSource
    .split("$path === '/api/admin/theme/stock'")[1]
    ?.split("$path === '/api/admin/analytics/settings'")[0] ?? "";

  assert.match(stockAction, /\$this->adminMutation\(\)/);
  assert.match(stockAction, /\$this->content->restoreStockTheme\(\)/);
  assert.doesNotMatch(stockAction, /\$_POST|jsonBody/);
});

test("stock theme remains pinned outside the three-slot revision list", () => {
  const studio = readFileSync(
    new URL("../src/components/admin/theme-studio.tsx", import.meta.url),
    "utf8"
  );
  const stockCardIndex = studio.indexOf("data-testid=\"stock-theme-card\"");
  const emptyStateIndex = studio.indexOf("revisions.length === 0");
  const revisionMapIndex = studio.indexOf("revisions.map((revision, index)");

  assert.ok(stockCardIndex > -1);
  assert.ok(emptyStateIndex > stockCardIndex);
  assert.ok(revisionMapIndex > stockCardIndex);
  assert.match(studio, /<strong>\{revisions\.length\} \/ 3<\/strong>/);
  assert.match(studio, /data-testid="restore-stock-theme"/);
  assert.match(studio, /onClick=\{onRestoreStock\}/);
});

test("background upload is the first theme step and drives both modes from one image", () => {
  const studio = readFileSync(
    new URL("../src/components/admin/theme-studio.tsx", import.meta.url),
    "utf8"
  );
  const backgroundStep = studio.indexOf('title="Background image"');
  const paletteStep = studio.indexOf('title="Palette"');

  assert.ok(backgroundStep > -1);
  assert.ok(paletteStep > backgroundStep);
  assert.doesNotMatch(studio, /wallpaperPresets|data-testid="wallpaper-presets"/);
  assert.doesNotMatch(studio, /Wallpaper URL/);
  assert.match(
    studio,
    /backgroundImage: processed\.dataUrl,[\s\S]*?light:\s*\{[\s\S]*?backgroundImage: processed\.dataUrl/
  );
  assert.match(
    studio,
    /decorativeShapes:\s*suggestion[\s\S]*?primaryColor:\s*suggestion\.dark\.accent[\s\S]*?secondaryColor:\s*suggestion\.dark\.accentAlt/
  );
  assert.match(
    studio,
    /function applySuggestion[\s\S]*?decorativeShapes:[\s\S]*?primaryColor:\s*palette\.accent[\s\S]*?secondaryColor:\s*palette\.accentAlt/
  );
  assert.match(studio, /serializeThemeDraft\(draftRef\.current\)/);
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

test("each contrast mode enforces its own rendered-role guarantees in both palettes", () => {
  const modes: ThemeContrastMode[] = ["soft", "balanced", "high", "editorial"];

  for (const contrast of modes) {
    const policy = getThemeContrastPolicy(contrast);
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
      assert.ok(contrastRatio(palette.foreground, palette.background) >= policy.text);
      assert.ok(contrastRatio(palette.muted, palette.background) >= policy.muted);
      assert.ok(contrastRatio(palette.foreground, palette.panel) >= policy.text);
      assert.ok(contrastRatio(palette.foreground, palette.panelStrong) >= policy.text);
      assert.ok(contrastRatio(palette.ink, palette.accent) >= policy.buttonText);
      assert.ok(contrastRatio(palette.accent, palette.background) >= policy.accent);
      assert.ok(contrastRatio(palette.accentAlt, palette.background) >= policy.accent);
      assert.ok(contrastRatio(palette.line, palette.background) >= policy.line);
    }
  }
});

test("light surface roles follow the selected background without changing dark tokens", () => {
  const first = normalizeSiteTheme({
    ...DEFAULT_SITE_THEME,
    light: {
      ...DEFAULT_SITE_THEME.light,
      background: "#bebbc3",
      contrast: "editorial"
    }
  });
  const second = normalizeSiteTheme({
    ...DEFAULT_SITE_THEME,
    light: {
      ...DEFAULT_SITE_THEME.light,
      background: "#d9c8b8",
      contrast: "editorial"
    }
  });
  const policy = getThemeContrastPolicy("editorial");

  assert.notEqual(first.light.panel, second.light.panel);
  assert.notEqual(first.light.panelStrong, second.light.panelStrong);
  assert.notEqual(first.light.panel.toLowerCase(), "#ffffff");
  assert.notEqual(first.light.panelStrong.toLowerCase(), "#ffffff");
  assert.ok(contrastRatio(first.light.foreground, first.light.panel) >= policy.text);
  assert.ok(contrastRatio(first.light.foreground, first.light.panelStrong) >= policy.text);
  assert.equal(first.panel, second.panel);
  assert.equal(first.panelStrong, second.panelStrong);
});

test("light hero and contact surfaces use background-derived tokens instead of white", () => {
  const homeStyles = readFileSync(
    new URL("../src/components/home/home-page.module.scss", import.meta.url),
    "utf8"
  );
  const eventsStyles = readFileSync(
    new URL("../src/components/home/events-page.module.scss", import.meta.url),
    "utf8"
  );
  const lightHero = homeStyles.slice(
    homeStyles.indexOf(':global(html[data-theme="light"]) .heroCard'),
    homeStyles.indexOf(':global(html[data-theme="light"]) .stringLine')
  );
  const lightHomeContactStart = homeStyles.indexOf(
    ':global(html[data-theme="light"]) .contact::before'
  );
  const lightEventsContactStart = eventsStyles.indexOf(
    ':global(html[data-theme="light"]) .contact::before'
  );
  const lightHomeContact = homeStyles.slice(
    lightHomeContactStart,
    homeStyles.indexOf(".contact p", lightHomeContactStart)
  );
  const lightEventsContact = eventsStyles.slice(
    lightEventsContactStart,
    eventsStyles.indexOf(".contact p", lightEventsContactStart)
  );

  for (const surface of [lightHero, lightHomeContact, lightEventsContact]) {
    assert.match(surface, /var\(--panel-strong\)/);
    assert.match(surface, /var\(--panel\)/);
    assert.match(surface, /var\(--background\)/);
    assert.doesNotMatch(surface, /rgba\(255,\s*(?:255|250),\s*(?:255|240)/);
  }

  const darkHero = homeStyles.slice(
    homeStyles.indexOf(".heroCard {"),
    homeStyles.indexOf(':global(html[data-theme="light"]) .heroCard')
  );
  assert.match(darkHero, /rgba\(255, 247, 234, 0\.16\)/);
});

test("AA palettes preserve a valid selected background while AAA minimally repairs it", () => {
  const pink = "#f466c5";
  const theme = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    light: {
      ...DEFAULT_SITE_THEME.light,
      background: pink,
      contrast: "soft"
    }
  });
  const soft = normalizeSiteTheme(theme).light;
  const balanced = normalizeSiteTheme({
    ...theme,
    light: { ...theme.light, contrast: "balanced" }
  }).light;
  const high = normalizeSiteTheme({
    ...theme,
    light: { ...theme.light, contrast: "high" }
  }).light;

  assert.equal(theme.light.background, pink);
  assert.equal(soft.background, pink);
  assert.equal(soft.adjustments.background, false);
  assert.ok(contrastRatio(soft.foreground, soft.background) >= 4.5);
  assert.ok(contrastRatio(soft.foreground, soft.background) < 7);
  assert.equal(balanced.background, pink);
  assert.notEqual(high.background, pink);
  assert.ok(contrastRatio(high.foreground, high.background) >= 7);
});

test("contrast policies survive storage and produce identical preview and public tokens", () => {
  const modes: ThemeContrastMode[] = ["soft", "balanced", "high", "editorial"];

  for (const contrast of modes) {
    const stored = normalizeThemeForStorage({
      ...DEFAULT_SITE_THEME,
      background: "#777777",
      contrast,
      light: {
        ...DEFAULT_SITE_THEME.light,
        background: "#777777",
        contrast
      }
    });
    const reloaded = normalizeThemeForStorage(JSON.parse(JSON.stringify(stored)));
    const publicVariables = themeCssVariables(reloaded);

    assert.equal(reloaded.contrast, contrast);
    assert.equal(reloaded.light.contrast, contrast);

    for (const paletteMode of ["dark", "light"] as const) {
      const preview = buildPreviewThemeStyle(reloaded, paletteMode);
      const prefix = paletteMode === "dark" ? "--dark" : "--light";
      assert.equal(preview["--background"], publicVariables[`${prefix}-background`]);
      assert.equal(preview["--foreground"], publicVariables[`${prefix}-foreground`]);
      assert.equal(preview["--muted"], publicVariables[`${prefix}-muted`]);
      assert.equal(preview["--line"], publicVariables[`${prefix}-line`]);
      assert.equal(preview["--panel"], publicVariables[`${prefix}-panel`]);
      assert.equal(preview["--panel-strong"], publicVariables[`${prefix}-panel-strong`]);
    }
  }
});

test("selected contrast modes persist through the real save and reload pipeline", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-contrast-mode-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  try {
    const content = normalizeSiteContent({
      ...defaultContent,
      theme: {
        ...defaultContent.theme,
        background: "#777777",
        contrast: "high",
        light: {
          ...defaultContent.theme.light,
          background: "#f466c5",
          contrast: "soft"
        }
      }
    });

    await saveSiteContent(content);
    const reloaded = await getSiteContent();
    const effective = normalizeSiteTheme(reloaded.theme);

    assert.equal(reloaded.theme.contrast, "high");
    assert.equal(reloaded.theme.light.contrast, "soft");
    assert.ok(contrastRatio(effective.foreground, effective.background) >= 7);
    assert.equal(effective.light.background, "#f466c5");
    assert.ok(contrastRatio(effective.light.foreground, effective.light.background) >= 4.5);
  } finally {
    if (previousPath === undefined) {
      delete process.env.SITE_CONTENT_FILE;
    } else {
      process.env.SITE_CONTENT_FILE = previousPath;
    }
    await rm(directory, { recursive: true, force: true });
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
      adminBorderWidth: 4,
      blurStrength: 24
    },
    decorativeShapes: {
      preset: "strata",
      primaryColor: "#b65c3a",
      secondaryColor: "#2a7f73",
      intensity: 63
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
  assert.equal(dark.shapePreset, "strata");
  assert.equal(dark.shapePrimary, "#b65c3a");
  assert.equal(dark.shapeSecondary, "#2a7f73");
  assert.equal(dark.shapeIntensity, 63);
  assert.notEqual(dark.accent, light.accent);
});

test("admin preview and public page share the same localized content view model", () => {
  const content = normalizeSiteContent({
    ...defaultContent,
    siteTitle: "EN sentinel title",
    subtitle: "EN sentinel subtitle",
    primaryCta: "EN sentinel CTA",
    testimonials: [
      { name: "EN sentinel name", role: "EN sentinel role", quote: "EN sentinel quote" }
    ],
    locales: {
      es: {
        ...defaultContent.locales?.es,
        siteTitle: "ES sentinel title",
        subtitle: "ES sentinel subtitle",
        primaryCta: "ES sentinel CTA",
        testimonials: [
          { name: "ES sentinel name", role: "ES sentinel role", quote: "ES sentinel quote" }
        ]
      }
    }
  });
  const en = buildHomeViewModel(content, "en");
  const es = buildHomeViewModel(content, "es");

  assert.equal(en.localized.siteTitle, "EN sentinel title");
  assert.equal(en.localized.primaryCta, "EN sentinel CTA");
  assert.equal(en.localized.testimonials[0].quote, "EN sentinel quote");
  assert.equal(es.localized.siteTitle, "ES sentinel title");
  assert.equal(es.localized.primaryCta, "ES sentinel CTA");
  assert.equal(es.localized.testimonials[0].quote, "ES sentinel quote");
  assert.equal(en.labels.services, "Services");
  assert.equal(es.labels.services, "Servicios");

  const publicPage = readFileSync(
    new URL("../src/components/home/home-page.tsx", import.meta.url),
    "utf8"
  );
  const adminPreview = readFileSync(
    new URL("../src/components/admin/live-theme-preview.tsx", import.meta.url),
    "utf8"
  );

  assert.match(publicPage, /buildHomeViewModel\(content, locale\)/);
  assert.match(adminPreview, /buildHomeViewModel\(content, locale\)/);
  assert.doesNotMatch(adminPreview, /One draft, three real viewports\.[\s\S]*?Live guitar · Guadalajara/);
  assert.match(adminPreview, /contentStatus === "saved"[\s\S]*?public parity/);
});

test("admin content edits target the selected locale and match the public homepage", () => {
  const original = normalizeSiteContent(defaultContent);
  const spanishDraft = updateLocalizedSiteCopy(
    original,
    "es",
    "siteTitle",
    "Guillermo Lopez Garcia"
  );
  const englishDraft = updateLocalizedSiteCopy(
    spanishDraft,
    "en",
    "siteTitle",
    "Guillermo Lopez Garcia · Guitar"
  );

  assert.equal(getLocalizedSiteCopy(englishDraft, "es").siteTitle, "Guillermo Lopez Garcia");
  assert.equal(
    buildHomeViewModel(englishDraft, "es").localized.siteTitle,
    "Guillermo Lopez Garcia"
  );
  assert.equal(
    buildHomeViewModel(englishDraft, "en").localized.siteTitle,
    "Guillermo Lopez Garcia · Guitar"
  );
  assert.equal(englishDraft.locales?.es?.siteTitle, "Guillermo Lopez Garcia");

  const editor = readFileSync(
    new URL("../src/components/admin/admin-dashboard.tsx", import.meta.url),
    "utf8"
  );
  assert.match(editor, /useState<SiteLocale>\("es"\)/);
  assert.match(editor, /getLocalizedSiteCopy\(content, contentLocale\)/);
  assert.match(editor, /updateLocalizedSiteCopy\(current, contentLocale, key, value\)/);
  assert.match(editor, /value=\{activeCopy\.siteTitle\}/);
});

test("legacy root title edits are promoted to the default Spanish homepage once", () => {
  const migrated = normalizeSiteContent({
    ...defaultContent,
    siteTitle: "Guillermo Lopez Garcia",
    locales: {
      es: {
        ...defaultContent.locales?.es,
        siteTitle: defaultContent.locales?.es?.siteTitle
      }
    }
  });
  const explicitlyLocalized = normalizeSiteContent({
    ...defaultContent,
    siteTitle: "Guillermo Lopez Garcia",
    locales: {
      es: {
        ...defaultContent.locales?.es,
        siteTitle: "Nombre español personalizado"
      }
    }
  });

  assert.equal(buildHomeViewModel(migrated, "es").localized.siteTitle, "Guillermo Lopez Garcia");
  assert.equal(
    buildHomeViewModel(explicitlyLocalized, "es").localized.siteTitle,
    "Nombre español personalizado"
  );
});

test("localized content survives the real save and reload pipeline", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-content-locale-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  try {
    const spanishDraft = updateLocalizedSiteCopy(
      normalizeSiteContent(defaultContent),
      "es",
      "siteTitle",
      "Guillermo López García"
    );
    const bilingualDraft = updateLocalizedSiteCopy(
      spanishDraft,
      "en",
      "siteTitle",
      "Guillermo Lopez Garcia · Guitar"
    );

    await saveSiteContent(bilingualDraft);
    const reloaded = await getSiteContent();

    assert.equal(buildHomeViewModel(reloaded, "es").localized.siteTitle, "Guillermo López García");
    assert.equal(
      buildHomeViewModel(reloaded, "en").localized.siteTitle,
      "Guillermo Lopez Garcia · Guitar"
    );
    assert.deepEqual(reloaded.theme, bilingualDraft.theme);
  } finally {
    if (previousPath === undefined) {
      delete process.env.SITE_CONTENT_FILE;
    } else {
      process.env.SITE_CONTENT_FILE = previousPath;
    }
    await rm(directory, { recursive: true, force: true });
  }
});

test("global social profiles normalize placeholders and retain editable business links", () => {
  const placeholders = normalizeSiteContent({
    ...defaultContent,
    socialLinks: {
      instagram: "https://instagram.com/",
      facebook: "",
      youtube: "https://www.youtube.com/@comando9072",
      spotify: "https://spotify.com/",
      whatsapp: ""
    }
  });
  const configured = normalizeSiteContent({
    ...defaultContent,
    socialLinks: {
      instagram: "https://www.instagram.com/guillermo.example/",
      facebook: "https://www.facebook.com/guillermo.example/",
      youtube: "https://www.youtube.com/@comando9072",
      spotify: "https://open.spotify.com/artist/example",
      whatsapp: "https://wa.me/5213312345678"
    }
  });

  assert.equal(placeholders.socialLinks.instagram, "");
  assert.equal(placeholders.socialLinks.spotify, "");
  assert.equal(placeholders.socialLinks.whatsapp, DEFAULT_WHATSAPP_URL);
  assert.equal(configured.socialLinks.instagram, "https://www.instagram.com/guillermo.example/");
  assert.equal(configured.socialLinks.facebook, "https://www.facebook.com/guillermo.example/");
  assert.equal(configured.socialLinks.whatsapp, "https://wa.me/5213312345678");
});

test("WhatsApp is the preferred bilingual contact with a useful prefilled brief", () => {
  assert.equal(normalizeWhatsAppUrl("3312116601"), DEFAULT_WHATSAPP_URL);
  assert.equal(normalizeWhatsAppUrl("+52 33 1211 6601"), DEFAULT_WHATSAPP_URL);

  const spanish = new URL(buildWhatsAppContactUrl(DEFAULT_WHATSAPP_URL, "es"));
  const english = new URL(buildWhatsAppContactUrl(DEFAULT_WHATSAPP_URL, "en"));

  assert.equal(spanish.origin + spanish.pathname, DEFAULT_WHATSAPP_URL);
  assert.match(spanish.searchParams.get("text") ?? "", /cotización de música en vivo/);
  assert.match(spanish.searchParams.get("text") ?? "", /Fecha:/);
  assert.match(english.searchParams.get("text") ?? "", /quote for live music/);
  assert.match(english.searchParams.get("text") ?? "", /Location:/);
  assert.equal(hasConfiguredBusinessEmail("booking@guillermolopezguitar.com"), false);
  assert.equal(hasConfiguredBusinessEmail("hola@guillermolopez.mx"), true);

  const packageLead = new URL(
    buildWhatsAppContactUrl(DEFAULT_WHATSAPP_URL, "es", "Cuarteto Jazzual")
  );
  assert.match(packageLead.searchParams.get("text") ?? "", /formato “Cuarteto Jazzual”/);
});

test("event packages migrate with a profitable price ladder and explicit travel terms", () => {
  const normalized = normalizeSiteContent({});
  const spanish = buildHomeViewModel(normalized, "es").localized;

  assert.deepEqual(
    spanish.eventPackages.map((eventPackage) => eventPackage.price),
    [
      "Desde $4,000 MXN",
      "Desde $8,000 MXN",
      "Desde $12,000 MXN",
      "Desde $16,000 MXN",
      "Desde $20,000 MXN"
    ]
  );
  assert.equal(spanish.eventPackages.filter((eventPackage) => eventPackage.featured).length, 1);
  assert.equal(spanish.eventPackages.find((eventPackage) => eventPackage.featured)?.title, "Cuarteto Jazzual");
  assert.match(spanish.eventPackagesNote, /Fuera del Periférico/);
  assert.match(spanish.eventPackagesNote, /anticipo del 50%/);
});

test("event package edits survive save and reload in both languages", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-event-packages-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;

  try {
    process.env.SITE_CONTENT_FILE = contentPath;
    const draft = structuredClone(defaultContent);
    draft.eventPackages[0].price = "From $4,500 MXN";
    draft.locales!.es!.eventPackages![0].price = "Desde $4,500 MXN";
    draft.eventPackagesNote = "EN event terms sentinel";
    draft.locales!.es!.eventPackagesNote = "ES condiciones sentinel";

    await saveSiteContent(draft);
    const reloaded = await getSiteContent();

    assert.equal(buildHomeViewModel(reloaded, "en").localized.eventPackages[0].price, "From $4,500 MXN");
    assert.equal(buildHomeViewModel(reloaded, "es").localized.eventPackages[0].price, "Desde $4,500 MXN");
    assert.equal(buildHomeViewModel(reloaded, "en").localized.eventPackagesNote, "EN event terms sentinel");
    assert.equal(buildHomeViewModel(reloaded, "es").localized.eventPackagesNote, "ES condiciones sentinel");
  } finally {
    if (previousPath === undefined) {
      delete process.env.SITE_CONTENT_FILE;
    } else {
      process.env.SITE_CONTENT_FILE = previousPath;
    }
    await rm(directory, { recursive: true, force: true });
  }
});

test("event pricing funnel is shared by homepage, events page, admin editor, and preview", () => {
  const homePage = readFileSync("src/components/home/home-page.tsx", "utf8");
  const eventsPage = readFileSync("src/components/home/events-page.tsx", "utf8");
  const eventsStyles = readFileSync("src/components/home/events-page.module.scss", "utf8");
  const admin = readFileSync("src/components/admin/admin-dashboard.tsx", "utf8");
  const preview = readFileSync("src/components/admin/live-theme-preview.tsx", "utf8");

  assert.match(homePage, /href="\/events#packages"/);
  assert.match(eventsPage, /id="packages"/);
  assert.match(
    eventsPage,
    /buildWhatsAppContactUrl\(\s*content\.socialLinks\.whatsapp,\s*locale,\s*eventPackage\.title,?\s*\)/,
  );
  assert.match(eventsStyles, /\.packageCard[\s\S]*?var\(--theme-border-width,\s*1px\)/);
  assert.match(admin, /Event packages & pricing/);
  assert.match(admin, /Pricing, travel & reservation terms/);
  assert.match(preview, /eventPackage\.title[\s\S]*?eventPackage\.price/);
});

test("event photography uses a distinct asset for every visible role", () => {
  const eventsPage = readFileSync("src/components/home/events-page.tsx", "utf8");
  const englishBlock = eventsPage.split("  en: {")[1]?.split("\n  es: {")[0] ?? "";
  const spanishBlock = eventsPage.split("\n  es: {")[1]?.split("\n};")[0] ?? "";
  const heroImages = ["/events/main1-gallery.jpg", "/events/main2-gallery.jpg"];

  for (const localeBlock of [englishBlock, spanishBlock]) {
    const localizedImages = [...localeBlock.matchAll(/"(\/events\/[^\"]+)"/g)].map(
      (match) => match[1]
    );

    assert.ok(localizedImages.length > 0);
    assert.equal(new Set(localizedImages).size, localizedImages.length);
    assert.equal(heroImages.some((image) => localizedImages.includes(image)), false);
    assert.ok(localizedImages.length >= 15);
    assert.match(localeBlock, /image: "\/events\/guillermo-stage-les-paul\.jpg"/);
    assert.match(localeBlock, /images: \["\/events\/guillermo-stage-les-paul-alt\.jpg"\]/);
    assert.match(localeBlock, /image: "\/events\/live-trio-restaurant\.jpg"/);
    assert.match(localeBlock, /image: "\/events\/venue-setup-night\.jpg"/);
    assert.match(localeBlock, /image: "\/events\/entrevista1\.jpg"/);
    assert.match(localeBlock, /images: \["\/events\/outdoor-event-setup\.jpg"\]/);
    assert.match(localeBlock, /image: "\/events\/guillermo-purple-live\.jpg"/);
    assert.doesNotMatch(localeBlock, /guillermo-outdoor-guitar/);
    assert.doesNotMatch(localeBlock, /beach-ceremony-quartet-v2/);
    assert.match(localeBlock, /images: \["\/events\/gold-strat-tone-detail\.jpg"\]/);
  }
});

test("preview theme style matches public variables except admin-only controls", () => {
  const presets: DecorativeShapePreset[] = [
    "fretwork",
    "radiance",
    "refraction",
    "strata",
    "silk",
    "polyphony",
    "tremolo",
    "virtuoso"
  ];

  for (const preset of presets) {
    for (const mode of ["dark", "light"] as const) {
      for (const intensity of [0, 50, 100]) {
        for (const borderWidth of [0, 3, 6]) {
          const draft: SiteTheme = {
            ...DEFAULT_SITE_THEME,
            accent: "#b65c3a",
            accentAlt: "#2a7f73",
            backgroundImage: "/events/stage1.jpg",
            light: {
              ...DEFAULT_SITE_THEME.light,
              accent: "#245c78",
              accentAlt: "#9d6c13",
              backgroundImage: "/events/hotel2.jpg"
            },
            surface: {
              wallpaperVisibility: 61,
              surfaceVisibility: 37,
              strongScrim: 91,
              mediumScrim: 52,
              borderRadius: 31,
              borderWidth,
              adminBorderWidth: 4,
              blurStrength: 24
            },
            decorativeShapes: {
              preset,
              primaryColor: "#b65c3a",
              secondaryColor: "#2a7f73",
              intensity
            }
          };
          const saved = JSON.parse(serializeThemeDraft(draft)) as SiteTheme;
          const publicVariables = themeCssVariables(saved);
          const previewStyle = buildPreviewThemeStyle(saved, mode);

          for (const [property, value] of Object.entries(publicVariables)) {
            if (property === "--theme-admin-border-width") continue;

            assert.equal(
              previewStyle[property as keyof typeof previewStyle],
              value,
              `${preset}/${mode}/${intensity}/${borderWidth}: ${property}`
            );
          }

          const mapping = buildPreviewThemeMapping(saved, mode);
          assert.equal(mapping.shapePreset, preset);
          assert.equal(mapping.shapeIntensity, intensity);
          assert.equal(mapping.borderWidth, borderWidth);
          assert.equal(previewStyle["--shape-opacity"], String(intensity / 100));
          assert.equal(previewStyle["--theme-border-width"], `${borderWidth}px`);
          assert.equal(previewStyle["--theme-admin-border-width"], undefined);
        }
      }
    }
  }
});

test("global border width emits exact zero, intermediate, and maximum values", () => {
  for (const borderWidth of [0, 3, 6]) {
    const variables = themeCssVariables({
      ...DEFAULT_SITE_THEME,
      surface: { ...DEFAULT_SITE_THEME.surface, borderWidth }
    });

    assert.equal(variables["--theme-border-width"], `${borderWidth}px`);
  }
});

test("admin and public border widths emit independent exact values", () => {
  const variables = themeCssVariables({
    ...DEFAULT_SITE_THEME,
    surface: {
      ...DEFAULT_SITE_THEME.surface,
      borderWidth: 0,
      adminBorderWidth: 1.5
    }
  });

  assert.equal(variables["--theme-border-width"], "0px");
  assert.equal(variables["--theme-admin-border-width"], "1.5px");
});

test("admin border width is absent from and cannot mutate public-site previews", () => {
  const narrowAdminBorders = {
    ...DEFAULT_SITE_THEME,
    surface: {
      ...DEFAULT_SITE_THEME.surface,
      borderWidth: 2.5,
      adminBorderWidth: 0
    }
  };
  const wideAdminBorders = {
    ...narrowAdminBorders,
    surface: {
      ...narrowAdminBorders.surface,
      adminBorderWidth: 6
    }
  };

  for (const mode of ["dark", "light"] as const) {
    assert.deepEqual(
      buildPreviewThemeMapping(narrowAdminBorders, mode),
      buildPreviewThemeMapping(wideAdminBorders, mode)
    );
    assert.deepEqual(
      buildPreviewThemeStyle(narrowAdminBorders, mode),
      buildPreviewThemeStyle(wideAdminBorders, mode)
    );
    assert.equal(
      buildPreviewThemeStyle(wideAdminBorders, mode)["--theme-admin-border-width"],
      undefined
    );
    assert.equal(
      buildPreviewThemeStyle(wideAdminBorders, mode)["--theme-border-width"],
      "2.5px"
    );
  }
});

test("theme studio clearly separates the admin border control", () => {
  const studio = readFileSync(
    new URL("../src/components/admin/theme-studio.tsx", import.meta.url),
    "utf8"
  );
  const styles = readFileSync(
    new URL("../src/components/admin/admin-dashboard.module.scss", import.meta.url),
    "utf8"
  );

  assert.match(studio, /token: "adminBorderWidth"/);
  assert.match(studio, /label: "Admin panel border width"/);
  assert.match(studio, /token: "adminBorderWidth"[\s\S]*?step: 0\.1/);
  assert.match(studio, /Does not change the public website/);
  assert.match(studio, /Admin UI/);
  assert.match(styles, /--admin-border-width: var\(--theme-admin-border-width, 1px\)/);
  assert.doesNotMatch(styles, /--admin-border-width: var\(--theme-border-width, 1px\)/);
  assert.match(styles, /\*:not\(\.previewStudio, \.previewStudio \*\)\s*\{\s*border-width: var\(--admin-border-width\)/);
  assert.doesNotMatch(styles, /\/\/ Inherit border geometry[\s\S]*?\n\s*\*\s*\{/);
  assert.match(styles, /\.adminBorderControl[\s\S]*?var\(--admin-accent-alt\)/);
});

test("responsive hero card uses compact content-balanced tablet and phone rules", () => {
  const stylesheet = readFileSync(
    new URL("../src/components/home/home-page.module.scss", import.meta.url),
    "utf8"
  );
  const responsiveHero = stylesheet.slice(stylesheet.indexOf("@media (max-width: 860px)"));

  assert.match(responsiveHero, /\.heroCard\s*\{[\s\S]*?aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(responsiveHero, /justify-content:\s*flex-start/);
  assert.match(responsiveHero, /max-width:\s*30rem/);
  assert.match(responsiveHero, /min-height:\s*0/);
  assert.match(responsiveHero, /@media \(max-width: 620px\)[\s\S]*?aspect-ratio:\s*1\.55/);
});

test("hero establishes the intended card, copy, and navigation layer order", () => {
  const stylesheet = readFileSync(
    new URL("../src/components/home/home-page.module.scss", import.meta.url),
    "utf8"
  );

  assert.match(stylesheet, /\.hero\s*\{[^}]*isolation:\s*isolate;[^}]*position:\s*relative;/);
  assert.match(stylesheet, /\.heroCopy\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*2;/);
  assert.match(stylesheet, /\.heroCard\s*\{[\s\S]*?inset-inline-start:\s*clamp\(-10rem,\s*-9vw,\s*-6rem\);[\s\S]*?z-index:\s*1;/);
  assert.match(stylesheet, /\.nav\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*4;/);
  assert.match(stylesheet, /\.heroCard\s*>\s*div,[\s\S]*?\.heroCard\s*>\s*small\s*\{[^}]*z-index:\s*1;/);
  assert.match(stylesheet, /@media \(max-width:\s*860px\)[\s\S]*?\.heroCard\s*\{[^}]*inset-inline-start:\s*0;/);
});

test("Spanish is the explicit default hero composition and keeps card copy out of the headline path", () => {
  const page = readFileSync(
    new URL("../src/components/home/home-page.tsx", import.meta.url),
    "utf8"
  );
  const stylesheet = readFileSync(
    new URL("../src/components/home/home-page.module.scss", import.meta.url),
    "utf8"
  );

  assert.match(page, /useSyncExternalStore<SiteLocale>\([\s\S]*?\(\) => "es",?\s*\)/);
  assert.match(page, /data-locale=\{locale\}/);
  assert.match(
    stylesheet,
    /@media \(min-width: 861px\)[\s\S]*?\.heroCard > div,[\s\S]*?\.heroCard > small\s*\{[^}]*align-self:\s*flex-end;[^}]*width:\s*min\(62%,\s*18rem\);/
  );
  assert.match(
    stylesheet,
    /\.page\[data-locale="es"\] \.hero h1\s*\{[^}]*font-size:\s*clamp\(4rem,\s*10\.75vw,\s*9\.5rem\);/
  );
  assert.match(
    stylesheet,
    /@media \(max-width: 860px\)[\s\S]*?\.heroCard > div,[\s\S]*?\.heroCard > small\s*\{[^}]*align-self:\s*stretch;[^}]*width:\s*auto;/
  );
});

test("decorative presets stay off the hero banner and only adorn body sections", () => {
  const homePage = readFileSync(
    new URL("../src/components/home/home-page.tsx", import.meta.url),
    "utf8"
  );
  const shapeComponent = readFileSync(
    new URL("../src/components/ui/decorative-shapes.tsx", import.meta.url),
    "utf8"
  );
  const shapeStyles = readFileSync(
    new URL("../src/components/ui/decorative-shapes.module.scss", import.meta.url),
    "utf8"
  );

  assert.doesNotMatch(homePage, /placement="hero"/);
  assert.doesNotMatch(shapeComponent, /\|\s*"hero"/);
  assert.match(homePage, /placement="services"/);
  assert.match(homePage, /placement="testimonials"/);
  assert.match(
    shapeStyles,
    /\.services\s*\{[^}]*--shape-overscan-x:[^}]*inset-inline:\s*calc\(50%\s*-\s*50vw\s*-\s*var\(--shape-overscan-x\)\)/
  );
  assert.match(
    shapeStyles,
    /\.gallery\s*\{[^}]*--shape-overscan-x:[^}]*inset-inline:\s*calc\(50%\s*-\s*50vw\s*-\s*var\(--shape-overscan-x\)\)/
  );
  assert.match(shapeStyles, /\.root\s*\{[^}]*overflow:\s*visible;/);
  assert.doesNotMatch(shapeStyles, /\.services\s*\{[^}]*overflow:\s*hidden;/);
});

test("decorative artwork uses overscan, expanded SVG filters, and soft preview edges", () => {
  const shapeComponent = readFileSync(
    new URL("../src/components/ui/decorative-shapes.tsx", import.meta.url),
    "utf8"
  );
  const shapeStyles = readFileSync(
    new URL("../src/components/ui/decorative-shapes.module.scss", import.meta.url),
    "utf8"
  );
  const homeStyles = readFileSync(
    new URL("../src/components/home/home-page.module.scss", import.meta.url),
    "utf8"
  );

  assert.match(shapeComponent, /filterUnits="userSpaceOnUse"/);
  assert.match(shapeComponent, /primitiveUnits="userSpaceOnUse"/);
  assert.match(shapeComponent, /x="-560"[\s\S]*?y="-520"[\s\S]*?width="2720"[\s\S]*?height="2220"/);
  assert.match(shapeComponent, /colorInterpolationFilters="sRGB"/);
  assert.match(
    shapeStyles,
    /\.testimonials\s*\{[^}]*--shape-overscan-x:[^}]*inset-inline:\s*calc\(50%\s*-\s*50vw\s*-\s*var\(--shape-overscan-x\)\)[^}]*transform:\s*rotate\(var\(--testimonial-rotation\)\)/
  );
  assert.doesNotMatch(shapeStyles, /\.testimonials\s*\{[^}]*width:\s*calc\(100vw/);
  for (const preset of ["fretwork", "radiance", "refraction", "strata", "silk", "polyphony", "tremolo", "virtuoso"]) {
    assert.match(
      shapeStyles,
      new RegExp(`\\.testimonials\\[data-shape-preset="${preset}"\\]`)
    );
  }
  assert.match(shapeComponent, /data-shape-dominant="true"/);
  assert.match(shapeComponent, /M-360 300H1960/);
  assert.doesNotMatch(shapeStyles, /\.preview svg\s*\{[^}]*mask-image:/);
  assert.match(shapeStyles, /\.compact svg\s*\{[^}]*-webkit-mask-image:\s*radial-gradient/);
  assert.match(homeStyles, /\.page::before[\s\S]*?-webkit-mask-image:\s*linear-gradient/);
});

test("decorative selector offers the curated five presets and premium vector constructions", () => {
  const component = readFileSync(
    new URL("../src/components/ui/decorative-shapes.tsx", import.meta.url),
    "utf8"
  );
  const shapeStyles = readFileSync(
    new URL("../src/components/ui/decorative-shapes.module.scss", import.meta.url),
    "utf8"
  );
  const studio = readFileSync(
    new URL("../src/components/admin/theme-studio.tsx", import.meta.url),
    "utf8"
  );

  for (const preset of ["radiance", "fretwork", "refraction", "strata", "silk", "polyphony", "tremolo", "virtuoso"]) {
    assert.match(component, new RegExp(`preset: "${preset}"`));
  }

  assert.doesNotMatch(component, /preset: "orbit"|settings\.preset === "orbit"/);
  assert.match(component, /Array\.from\(\{ length: 72 \}/);
  assert.match(component, /Array\.from\(\{ length: 19 \}/);
  assert.match(component, /<radialGradient/);
  assert.match(component, /className=\{styles\.radianceBright\}[\s\S]*?data-shape-dominant="true"/);
  assert.match(component, /className=\{styles\.counterpointUpper\}[\s\S]*?data-shape-dominant="true"/);
  assert.match(shapeStyles, /\.radianceFine line[\s\S]*?stroke-width:/);
  assert.match(shapeStyles, /\.counterpointUpper path[\s\S]*?stroke-width:/);
  assert.match(component, /--shape-theme-primary-local/);
  assert.match(component, /--shape-theme-secondary-local/);
  assert.match(component, /--shape-theme-foreground-local/);
  assert.match(studio, /palette=\{activeEffective\}/);
  assert.match(studio, /data-testid="shape-theme-palette-checkbox"/);
  assert.match(studio, /<strong>Include theme colors<\/strong>/);
  assert.match(studio, /updateDecorativeShape\("useThemePalette", event\.target\.checked\)/);
  assert.ok(studio.indexOf('data-testid="shape-live-preview"') < studio.indexOf('id="shape-primary"'));
});

test("the shared decorative palette follows the checkbox and active dark/light theme", () => {
  const component = readFileSync(
    new URL("../src/components/ui/decorative-shapes.tsx", import.meta.url),
    "utf8"
  );
  const preview = readFileSync(
    new URL("../src/components/admin/live-theme-preview.tsx", import.meta.url),
    "utf8"
  );
  const publicPage = readFileSync(
    new URL("../src/components/home/home-page.tsx", import.meta.url),
    "utf8"
  );
  const enabledTheme = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    accent: "#d15a36",
    accentAlt: "#2b8a78",
    light: {
      ...DEFAULT_SITE_THEME.light,
      accent: "#285f91",
      accentAlt: "#9a641f"
    },
    decorativeShapes: {
      ...DEFAULT_SITE_THEME.decorativeShapes,
      preset: "virtuoso",
      primaryColor: "#a14c32",
      secondaryColor: "#24766b",
      useThemePalette: true
    }
  });
  const effective = normalizeSiteTheme(enabledTheme);
  const darkColors = buildDecorativeShapePalette(
    enabledTheme.decorativeShapes,
    effective
  );
  const lightColors = buildDecorativeShapePalette(
    enabledTheme.decorativeShapes,
    effective.light
  );
  const disabledTheme = normalizeThemeForStorage({
    ...enabledTheme,
    decorativeShapes: {
      ...enabledTheme.decorativeShapes,
      useThemePalette: false
    }
  });
  const disabledColors = buildDecorativeShapePalette(
    disabledTheme.decorativeShapes,
    effective
  );

  assert.deepEqual(disabledColors, ["#a14c32", "#24766b"]);
  assert.deepEqual(darkColors, [
    "#a14c32",
    "#24766b",
    effective.accent,
    effective.accentAlt,
    effective.foreground
  ]);
  assert.deepEqual(lightColors, [
    "#a14c32",
    "#24766b",
    effective.light.accent,
    effective.light.accentAlt,
    effective.light.foreground
  ]);
  assert.notDeepEqual(darkColors.slice(2), lightColors.slice(2));
  assert.ok(darkColors.every(isResolvedCanvasColor));
  assert.ok(lightColors.every(isResolvedCanvasColor));
  assert.ok(disabledColors.every(isResolvedCanvasColor));
  assert.equal(buildPreviewThemeMapping(enabledTheme, "dark").shapeUsesThemePalette, true);
  assert.equal(buildPreviewThemeMapping(disabledTheme, "dark").shapeUsesThemePalette, false);
  assert.match(component, /buildDecorativeShapePalette\(settings, palette\)/);
  assert.match(component, /colors=\{resolvedPalette\}/);
  assert.match(publicPage, /useThemeMode\(\)/);
  assert.match(publicPage, /palette=\{activeShapePalette\}/);
  assert.match(preview, /palette=\{shapePalette\}/);
  assert.match(component, /data-shape-theme-palette=\{useThemePalette \? "on" : "off"\}/);
  assert.match(preview, /data-shape-theme-palette/);
});

test("the production Canvas ray painter receives only resolved colors", () => {
  const strokes: string[] = [];
  const fills: string[] = [];
  let strokeCalls = 0;
  let fillCalls = 0;
  const context = {
    globalAlpha: 1,
    lineWidth: 1,
    arc() {},
    beginPath() {},
    fill() { fillCalls += 1; },
    lineTo() {},
    moveTo() {},
    stroke() { strokeCalls += 1; }
  } as Record<string, unknown>;
  Object.defineProperty(context, "strokeStyle", {
    configurable: true,
    get: () => strokes.at(-1) ?? "#000000",
    set: (value: string) => strokes.push(value)
  });
  Object.defineProperty(context, "fillStyle", {
    configurable: true,
    get: () => fills.at(-1) ?? "#000000",
    set: (value: string) => fills.push(value)
  });

  const effective = normalizeSiteTheme({
    ...DEFAULT_SITE_THEME,
    decorativeShapes: {
      ...DEFAULT_SITE_THEME.decorativeShapes,
      preset: "virtuoso",
      useThemePalette: true
    }
  });
  const colors = buildDecorativeShapePalette(
    effective.decorativeShapes,
    effective
  );

  for (const color of [...colors, "var(--accent)"]) {
    paintVirtuosoRay(
      context as Parameters<typeof paintVirtuosoRay>[0],
      {
        color,
        endpointRadius: 2,
        ex: 20,
        ey: 30,
        lineWidth: 1.5,
        opacity: 0.5,
        sx: 1,
        sy: 2
      }
    );
  }

  assert.equal(strokeCalls, colors.length + 1);
  assert.equal(fillCalls, colors.length + 1);
  assert.ok(strokes.every(isResolvedCanvasColor));
  assert.ok(fills.every(isResolvedCanvasColor));
  assert.doesNotMatch(strokes.join(" "), /var\(/);
  assert.doesNotMatch(fills.join(" "), /var\(/);
  assert.deepEqual(strokes.slice(0, colors.length), colors);
  assert.deepEqual(fills.slice(0, colors.length), colors);
});

test("admin device preview includes a lower ribbon behind testimonial surfaces", () => {
  const preview = readFileSync(
    new URL("../src/components/admin/live-theme-preview.tsx", import.meta.url),
    "utf8"
  );
  const previewStyles = readFileSync(
    new URL("../src/components/admin/admin-dashboard.module.scss", import.meta.url),
    "utf8"
  );

  assert.match(preview, /className=\{styles\.sampleTestimonialRibbon\}[\s\S]*?placement="preview"/);
  assert.match(preview, /shapePalette=\{active\}/);
  assert.match(preview, /palette=\{shapePalette\}/);
  assert.match(previewStyles, /\.sampleLower\s*\{[^}]*isolation:\s*isolate;[^}]*position:\s*relative;/);
  assert.match(previewStyles, /\.sampleTestimonialRibbon\s*\{[^}]*width:\s*230%;[^}]*z-index:\s*-1;/);
  assert.match(preview, /buildHomeViewModel\(content, locale\)/);
  assert.match(preview, /data-preview-content-status=\{contentStatus\}/);
  assert.match(previewStyles, /\.sampleIdentity\s*\{[\s\S]*?border-radius:\s*var\(--theme-border-radius\)/);
});

test("decorative shape intensity is applied without preview-only attenuation", () => {
  const component = readFileSync(
    new URL("../src/components/ui/decorative-shapes.tsx", import.meta.url),
    "utf8"
  );

  assert.match(component, /"--shape-opacity-local":\s*String\(settings\.intensity\s*\/\s*100\)/);
  assert.match(component, /"--shape-primary-local":\s*resolvedPalette\[0\]/);
  assert.match(component, /"--shape-secondary-local":\s*resolvedPalette\[1\]/);
  assert.match(component, /"--shape-theme-primary-local":\s*resolvedPalette\[2\]/);
  assert.doesNotMatch(component, /placementOpacity|\*\s*0\.8/);
});

test("public structural separators and preview frames honor border width zero", () => {
  const signalStyles = readFileSync(
    new URL("../src/components/home/signal-burst.module.scss", import.meta.url),
    "utf8"
  );
  const homeStyles = readFileSync(
    new URL("../src/components/home/home-page.module.scss", import.meta.url),
    "utf8"
  );
  const previewStyles = readFileSync(
    new URL("../src/components/admin/admin-dashboard.module.scss", import.meta.url),
    "utf8"
  );

  assert.doesNotMatch(signalStyles, /border-(?:top|bottom):\s*1px/);
  assert.match(signalStyles, /height:\s*var\(--theme-border-width,\s*1px\)/);
  assert.match(homeStyles, /\.contact::before[\s\S]*?var\(--theme-border-width,\s*1px\)/);
  assert.doesNotMatch(previewStyles, /max\(1px,\s*var\(--theme-border-width\)\)/);
  assert.match(previewStyles, /\.deviceScreen[\s\S]*?border:\s*var\(--theme-border-width\)/);
});

test("reusable UI icons are inline vectors without browser glyph fallbacks", () => {
  const icons = readFileSync(
    new URL("../src/components/ui/vector-icons.tsx", import.meta.url),
    "utf8"
  );
  const publicComponents = [
    "../src/components/home/home-page.tsx",
    "../src/components/home/theme-mode-toggle.tsx",
    "../src/components/admin/live-theme-preview.tsx",
    "../src/components/admin/admin-dashboard.tsx",
    "../src/components/admin/theme-studio.tsx"
  ]
    .map((file) => readFileSync(new URL(file, import.meta.url), "utf8"))
    .join("\n");

  assert.match(icons, /viewBox="0 0 24 24"/);
  assert.match(icons, /stroke:\s*"currentColor"/);
  assert.match(icons, /"aria-hidden":\s*true/);
  assert.doesNotMatch(publicComponents, /[☀☾↗▶►◌]/u);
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

test("video showcase defaults and localized editorial links migrate safely", () => {
  const normalized = normalizeSiteContent({});
  const spanish = buildHomeViewModel(normalized, "es");

  assert.equal(normalized.videoShowcaseVersion, 5);
  assert.equal(normalized.videos.length, 8);
  assert.equal(spanish.localized.videos.length, 8);
  assert.equal(normalized.videos[0].sourceType, "mp4");
  assert.equal(normalized.videos[0].contextUrl, "https://www.facebook.com/search/top?q=jazzual");
  assert.equal(spanish.localized.videos[2].contextUrl, "https://www.facebook.com/eryka.lua");
  assert.equal(
    spanish.localized.videos[2].contextLinks[0]?.url,
    "https://www.instagram.com/eryka.lua/"
  );
  assert.equal(normalized.videos[6].title, "Freedom Chaser · An original by Guillermo López");
  assert.equal(normalized.videos[6].sourceType, "youtube");
  assert.match(spanish.localized.videos[6].eyebrow, /Composición original/);
  assert.equal(normalized.videos[7].url, "https://www.youtube.com/watch?v=9cAF1J56jUI");

  const legacy = normalizeSiteContent({
    videoTitle: "Legacy feature",
    videoText: "Preserved legacy description",
    videoUrl: "https://youtu.be/WVzK-OVU2ys?t=42s"
  });

  assert.equal(legacy.videos.length, 1);
  assert.equal(legacy.videos[0].sourceType, "youtube");
  assert.equal(legacy.videos[0].title, "Legacy feature");
  assert.equal(legacy.videos[0].description, "Preserved legacy description");
  assert.deepEqual(normalizeSiteContent({ ...defaultContent, videos: [] }).videos, []);
});

test("video showcase migrations append new performances and apply the latest sales copy once", () => {
  const spanishDefaults = defaultContent.locales?.es?.videos ?? [];
  const migrated = normalizeSiteContent({
    ...defaultContent,
    videoShowcaseVersion: 1,
    videos: defaultContent.videos.slice(0, 3),
    locales: {
      es: {
        ...defaultContent.locales?.es,
        videos: spanishDefaults.slice(0, 3)
      }
    }
  });
  const expectedNewIds = [
    "jazzual-chameleon",
    "jazzual-smooth-operator",
    "jazzual-live-blues",
    "guillermo-freedom-chaser",
    "guillermo-the-way-you-look-tonight"
  ];

  assert.equal(migrated.videoShowcaseVersion, 5);
  assert.equal(migrated.videos.length, 8);
  assert.equal(migrated.locales?.es?.videos?.length, 8);
  assert.deepEqual(migrated.videos.slice(3).map((video) => video.id), expectedNewIds);
  assert.deepEqual(
    migrated.locales?.es?.videos?.slice(3).map((video) => video.id),
    expectedNewIds
  );
  assert.equal(new Set(migrated.videos.map((video) => video.id)).size, 8);

  const reloaded = normalizeSiteContent(migrated);
  assert.equal(reloaded.videos.length, 8);
  assert.equal(new Set(reloaded.videos.map((video) => video.id)).size, 8);
});

test("video showcase version three upgrades known copy without replacing admin edits", () => {
  const spanishDefaults = defaultContent.locales?.es?.videos ?? [];
  const customDescription = "Custom description written in the admin.";
  const migrated = normalizeSiteContent({
    ...defaultContent,
    videoShowcaseVersion: 2,
    videos: defaultContent.videos.map((video) => ({
      ...video,
      description:
        video.id === "jazzual-chameleon"
          ? "A compact live take built on a deep funk pocket, with the guitar shaping rhythmic space and answering the ensemble in real time."
          : video.id === "jazzual-smooth-operator"
            ? customDescription
            : video.description
    })),
    locales: {
      es: {
        ...defaultContent.locales?.es,
        videos: spanishDefaults.map((video) => ({
          ...video,
          description:
            video.id === "jazzual-sheriff"
              ? "Jazzual transforma el pulso conocido del reggae en un diálogo elástico: guitarra, bajo, saxofón y batería escuchando hacia delante."
              : video.description
        }))
      }
    }
  });

  assert.equal(migrated.videoShowcaseVersion, 5);
  assert.equal(
    migrated.videos.find((video) => video.id === "jazzual-chameleon")?.description,
    defaultContent.videos.find((video) => video.id === "jazzual-chameleon")?.description
  );
  assert.equal(
    migrated.locales?.es?.videos?.find((video) => video.id === "jazzual-sheriff")?.description,
    spanishDefaults.find((video) => video.id === "jazzual-sheriff")?.description
  );
  assert.equal(
    migrated.videos.find((video) => video.id === "jazzual-smooth-operator")?.description,
    customDescription
  );
});

test("video showcase version four adds artist credits without duplicating saved links", () => {
  const legacyVideos = defaultContent.videos.map((video) => ({
    ...video,
    contextLabel: video.id === "jazzual-bass-day" ? "" : video.contextLabel,
    contextUrl: video.id === "jazzual-bass-day" ? "" : video.contextUrl,
    contextLinks: []
  }));
  const migrated = normalizeSiteContent({
    ...defaultContent,
    videoShowcaseVersion: 3,
    videos: legacyVideos,
    locales: {
      es: {
        ...defaultContent.locales?.es,
        videos: legacyVideos
      }
    }
  });
  const eryka = migrated.videos.find((video) => video.id === "eryka-lua-alicia-keys");
  const bassDay = migrated.videos.find((video) => video.id === "jazzual-bass-day");
  const jazzual = migrated.videos.filter((video) => video.id.startsWith("jazzual-") && video.id !== "jazzual-bass-day");

  assert.equal(migrated.videoShowcaseVersion, 5);
  assert.equal(bassDay?.contextUrl, "https://www.instagram.com/erickgio27/?hl=en");
  assert.deepEqual(getVideoContextLinks(eryka!), [
    { label: "Visit Eryka Lua", url: "https://www.facebook.com/eryka.lua" },
    { label: "Eryka Lua · Instagram", url: "https://www.instagram.com/eryka.lua/" }
  ]);
  assert.ok(jazzual.every((video) => video.contextUrl.includes("facebook.com/search/top")));

  const reloaded = normalizeSiteContent(migrated);
  assert.deepEqual(getVideoContextLinks(reloaded.videos[2]), getVideoContextLinks(eryka!));
});

test("video showcase version five appends both YouTube performances without replacing edits", () => {
  const spanishDefaults = defaultContent.locales?.es?.videos ?? [];
  const customDescription = "Keep this admin-authored description.";
  const existingVideos = defaultContent.videos.slice(0, 6).map((video, index) =>
    index === 0 ? { ...video, description: customDescription } : video
  );
  const migrated = normalizeSiteContent({
    ...defaultContent,
    videoShowcaseVersion: 4,
    videos: existingVideos,
    locales: {
      es: {
        ...defaultContent.locales?.es,
        videos: spanishDefaults.slice(0, 6)
      }
    }
  });

  assert.equal(migrated.videoShowcaseVersion, 5);
  assert.equal(migrated.videos.length, 8);
  assert.equal(migrated.videos[0].description, customDescription);
  assert.deepEqual(migrated.videos.slice(6).map((video) => video.id), [
    "guillermo-freedom-chaser",
    "guillermo-the-way-you-look-tonight"
  ]);
  assert.deepEqual(migrated.locales?.es?.videos?.slice(6).map((video) => video.id), [
    "guillermo-freedom-chaser",
    "guillermo-the-way-you-look-tonight"
  ]);

  const reloaded = normalizeSiteContent(migrated);
  assert.equal(reloaded.videos.length, 8);
  assert.equal(new Set(reloaded.videos.map((video) => video.id)).size, 8);
});

test("video sources validate privacy embeds, start times, and safe MP4 paths", () => {
  assert.equal(getYouTubeVideoId("https://youtu.be/WVzK-OVU2ys?t=42s"), "WVzK-OVU2ys");
  assert.equal(getYouTubeVideoId("https://www.youtube.com/shorts/WVzK-OVU2ys"), "WVzK-OVU2ys");
  assert.equal(getYouTubeStartSeconds("https://youtube.com/watch?v=WVzK-OVU2ys&t=42s"), 42);
  assert.match(
    getYouTubeEmbedUrl("https://youtube.com/watch?v=WVzK-OVU2ys&t=42s") ?? "",
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/WVzK-OVU2ys\?.*start=42/
  );
  assert.equal(getYouTubeVideoId("https://example.com/watch?v=WVzK-OVU2ys"), null);
  assert.equal(getYouTubeEmbedUrl("javascript:alert(1)"), null);
  assert.equal(isSafeMp4Url("/videos/performance.mp4"), true);
  assert.equal(isSafeMp4Url("/../private/performance.mp4"), false);
  assert.equal(isSafeMp4Url("http://example.com/performance.mp4"), false);
});

test("video collection survives the real save and reload pipeline in order", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-videos-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;
  const videos = [
    { ...defaultContent.videos[2], title: "First sentinel" },
    {
      ...defaultContent.videos[0],
      id: "youtube-sentinel",
      sourceType: "youtube" as const,
      title: "Second sentinel",
      url: "https://www.youtube.com/watch?v=WVzK-OVU2ys&t=12s",
      poster: ""
    }
  ];

  try {
    await saveSiteContent({ ...defaultContent, videos });
    const reloaded = await getSiteContent();

    assert.deepEqual(reloaded.videos, videos);
    assert.deepEqual(buildHomeViewModel(reloaded, "en").localized.videos, videos);
  } finally {
    if (previousPath === undefined) delete process.env.SITE_CONTENT_FILE;
    else process.env.SITE_CONTENT_FILE = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});

test("video player, responsive rail, and admin preview share the public model", () => {
  const showcase = readFileSync(
    new URL("../src/components/home/video-showcase.tsx", import.meta.url),
    "utf8"
  );
  const showcaseStyles = readFileSync(
    new URL("../src/components/home/video-showcase.module.scss", import.meta.url),
    "utf8"
  );
  const publicPage = readFileSync(
    new URL("../src/components/home/home-page.tsx", import.meta.url),
    "utf8"
  );
  const adminPreview = readFileSync(
    new URL("../src/components/admin/live-theme-preview.tsx", import.meta.url),
    "utf8"
  );

  assert.match(showcase, /<video[\s\S]*?controls[\s\S]*?playsInline[\s\S]*?preload="metadata"/);
  assert.doesNotMatch(showcase, /autoPlay/);
  assert.match(showcase, /youtube-nocookie|from "@\/lib\/video"/);
  assert.match(showcaseStyles, /@media \(max-width: 620px\)[\s\S]*?grid-auto-flow:\s*column;[\s\S]*?scroll-snap-type:\s*inline mandatory/);
  assert.match(showcaseStyles, /@media \(min-width: 1024px\)[\s\S]*?max-height:\s*clamp\(23rem,\s*32vw,\s*31rem\);[\s\S]*?overflow-y:\s*auto/);
  assert.match(publicPage, /<VideoShowcase[\s\S]*?videos=\{localized\.videos\}/);
  assert.match(adminPreview, /const \{ labels, localized, previewVideo \} = viewModel/);
  assert.match(adminPreview, /previewVideo\.title/);
  assert.match(adminPreview, /previewVideo\.poster/);
});

test("shipped video assets have compact posters and production media files", () => {
  const localVideos = defaultContent.videos.filter((video) => video.sourceType === "mp4");
  const youtubeVideos = defaultContent.videos.filter((video) => video.sourceType === "youtube");

  assert.equal(localVideos.length, 6);
  assert.deepEqual(youtubeVideos.map((video) => getYouTubeVideoId(video.url)), [
    "AZGrF-8FmM4",
    "9cAF1J56jUI"
  ]);
  assert.ok(youtubeVideos.every((video) => video.poster.startsWith("https://i.ytimg.com/vi/")));

  for (const video of localVideos) {
    const media = statSync(new URL(`../public${video.url}`, import.meta.url));
    const poster = statSync(new URL(`../public${video.poster}`, import.meta.url));

    assert.ok(media.size > 100_000, `${video.id} media is unexpectedly small`);
    assert.ok(media.size < 25_000_000, `${video.id} media is too large for the page`);
    assert.ok(poster.size > 5_000, `${video.id} poster is unexpectedly small`);
    assert.ok(poster.size < 500_000, `${video.id} poster is too large`);
  }
});
