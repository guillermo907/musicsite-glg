import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { defaultContent } from "../src/lib/default-content";
import { normalizeSiteContent } from "../src/lib/content-normalizer";
import {
  buildThemeHistory,
  restoreThemeFromHistory
} from "../src/lib/theme-history";
import {
  DEFAULT_SITE_THEME,
  DEFAULT_THEME_FAVICON,
  normalizeThemeFavicon,
  normalizeThemeForStorage,
  themeCssVariables
} from "../src/lib/theme-contrast";
import { serializeThemeDraft } from "../src/lib/theme-payload";
import { STOCK_SITE_THEME } from "../src/lib/theme-stock";
import type { SiteContent, SiteTheme } from "../src/lib/types";

test("favicon settings use stable defaults for legacy and malformed themes", () => {
  assert.deepEqual(normalizeThemeFavicon(undefined), DEFAULT_THEME_FAVICON);
  assert.deepEqual(
    normalizeThemeFavicon({
      shape: "oval",
      figure: "bass-headstock",
      colorScheme: "manual",
      fontStyle: "comic",
      showLetters: "yes"
    }),
    DEFAULT_THEME_FAVICON
  );

  const legacy = normalizeThemeForStorage({
    accent: "#123456",
    light: { accent: "#abcdef" }
  });
  assert.deepEqual(legacy.favicon, DEFAULT_THEME_FAVICON);
  assert.equal("darkFavicon" in legacy, false);
  assert.equal("lightFavicon" in legacy, false);
});

test("one favicon configuration survives normalization, serialization, and reload", () => {
  const favicon = {
    shape: "guitar-pick",
    figure: "bridge-strings",
    colorScheme: "dual-halo",
    fontStyle: "editorial",
    showLetters: false
  } as const;
  const draft: SiteTheme = { ...DEFAULT_SITE_THEME, favicon };
  const payload = JSON.parse(serializeThemeDraft(draft)) as SiteTheme;
  const reloaded = normalizeSiteContent({
    ...defaultContent,
    theme: payload
  } as SiteContent);

  assert.deepEqual(payload.favicon, favicon);
  assert.deepEqual(reloaded.theme.favicon, favicon);
  assert.deepEqual(reloaded.theme.light, payload.light);
  assert.equal("favicon" in reloaded.theme.light, false);
});

test("theme history and restoration preserve all favicon choices", () => {
  const current = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    favicon: {
      shape: "rounded-square",
      figure: "soundhole",
      colorScheme: "accent-hero",
      fontStyle: "stock",
      showLetters: true
    }
  });
  const next = normalizeThemeForStorage({
    ...current,
    favicon: {
      shape: "square",
      figure: "fretboard",
      colorScheme: "alternate-hero",
      fontStyle: "compact",
      showLetters: false
    }
  });
  const history = buildThemeHistory(
    [],
    current,
    next,
    "2026-09-03T18:00:00.000Z"
  );

  assert.deepEqual(history[0].theme.favicon, current.favicon);
  const restored = restoreThemeFromHistory(
    next,
    history,
    history[0].id,
    "2026-09-03T18:01:00.000Z"
  );
  assert.ok(restored);
  assert.deepEqual(restored.theme.favicon, current.favicon);
  assert.deepEqual(restored.themeHistory[0].theme.favicon, next.favicon);
});

test("favicon settings are present in defaults, stock, production data, and CSS serialization", () => {
  const saved = JSON.parse(
    readFileSync(new URL("../data/site-content.json", import.meta.url), "utf8")
  ) as SiteContent;
  const custom = normalizeThemeForStorage({
    ...DEFAULT_SITE_THEME,
    favicon: {
      shape: "square",
      figure: "fretboard",
      colorScheme: "alternate-hero",
      fontStyle: "compact",
      showLetters: false
    }
  });
  const variables = themeCssVariables(custom);

  assert.deepEqual(defaultContent.theme.favicon, DEFAULT_THEME_FAVICON);
  assert.deepEqual(STOCK_SITE_THEME.favicon, DEFAULT_THEME_FAVICON);
  assert.ok(Object.isFrozen(STOCK_SITE_THEME.favicon));
  assert.deepEqual(saved.theme.favicon, DEFAULT_THEME_FAVICON);
  assert.equal(variables["--favicon-shape"], "square");
  assert.equal(variables["--favicon-figure"], "fretboard");
  assert.equal(variables["--favicon-color-scheme"], "alternate-hero");
  assert.equal(variables["--favicon-font-style"], "compact");
  assert.equal(variables["--favicon-show-letters"], "0");
});
