import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

import {
  buildThemeFavicon,
  buildThemeFaviconDataUrl,
  buildThemeFaviconSvg,
  DEFAULT_THEME_FAVICON_PALETTE,
  normalizeThemeFaviconPalette,
  normalizeThemeFaviconSettings,
  resolveThemeFaviconPalette,
  THEME_FAVICON_COLOR_SCHEMES,
  THEME_FAVICON_FIGURES,
  THEME_FAVICON_FONT_STYLES,
  THEME_FAVICON_SHAPES,
} from "../src/lib/theme-favicon";

const darkPalette = {
  background: "#121212",
  foreground: "#fffaf2",
  accent: "#6200ee",
  accentAlt: "#03dac6",
  contrast: "balanced" as const,
};

const lightPalette = {
  background: "#ffffff",
  foreground: "#130f0c",
  accent: "#a93600",
  accentAlt: "#00796b",
  contrast: "editorial" as const,
};

function extractStrings(svg: string) {
  return Array.from(
    svg.matchAll(
      /<line data-guitar-string="(\d+)" x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"\/>/g,
    ),
  );
}

async function rasterStats(svg: string, size: 16 | 32 | 64) {
  const { data, info } = await sharp(Buffer.from(svg))
    .resize(size, size, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let visiblePixels = 0;
  let topLuminance = 0;
  let topSamples = 0;
  const opaqueColors = new Set<string>();

  for (let index = 0; index < data.length; index += info.channels) {
    const alpha = data[index + 3];
    if (alpha === 0) continue;
    visiblePixels += 1;
    if (alpha > 180) {
      opaqueColors.add(`${data[index]},${data[index + 1]},${data[index + 2]}`);
    }
    const pixel = index / info.channels;
    const y = Math.floor(pixel / info.width);
    if (y >= Math.round(size * 0.08) && y <= Math.round(size * 0.25)) {
      topLuminance +=
        (0.2126 * data[index] +
          0.7152 * data[index + 1] +
          0.0722 * data[index + 2]) *
        (alpha / 255);
      topSamples += 1;
    }
  }

  const alphaAt = (x: number, y: number) =>
    data[(y * info.width + x) * info.channels + 3];
  const sourceScale = size / 64;
  const stringXs = [5, 15.8, 26.6, 37.4, 48.2, 59].map((x) =>
    Math.min(size - 1, Math.round(x * sourceScale)),
  );
  let stringLuminance = 0;
  let stringSamples = 0;
  for (const x of stringXs) {
    for (let y = Math.round(7 * sourceScale); y <= Math.round(16 * sourceScale); y += 1) {
      const offset = (y * info.width + x) * info.channels;
      stringLuminance +=
        0.2126 * data[offset] +
        0.7152 * data[offset + 1] +
        0.0722 * data[offset + 2];
      stringSamples += 1;
    }
  }

  return {
    visiblePixels,
    opaqueColors: opaqueColors.size,
    cornerAlpha: [
      alphaAt(0, 0),
      alphaAt(info.width - 1, 0),
      alphaAt(0, info.height - 1),
      alphaAt(info.width - 1, info.height - 1),
    ],
    topLuminance: topSamples ? topLuminance / topSamples : 0,
    stringLuminance: stringSamples ? stringLuminance / stringSamples : 0,
    edgeAlphaMax: {
      top: Math.max(...Array.from({ length: info.width }, (_, x) => alphaAt(x, 0))),
      right: Math.max(...Array.from({ length: info.height }, (_, y) => alphaAt(info.width - 1, y))),
      bottom: Math.max(...Array.from({ length: info.width }, (_, x) => alphaAt(x, info.height - 1))),
      left: Math.max(...Array.from({ length: info.height }, (_, y) => alphaAt(0, y))),
    },
  };
}

test("all 512 shape, figure, scheme, font, and letter combinations use one renderer", () => {
  let count = 0;
  for (const shape of THEME_FAVICON_SHAPES) {
    for (const figure of THEME_FAVICON_FIGURES) {
      for (const colorScheme of THEME_FAVICON_COLOR_SCHEMES) {
        for (const fontStyle of THEME_FAVICON_FONT_STYLES) {
          for (const showLetters of [true, false]) {
            const result = buildThemeFavicon({
              settings: { shape, figure, colorScheme, fontStyle, showLetters },
              effectiveTheme: darkPalette,
            });
            count += 1;
            assert.match(result.svg, /<clipPath id="theme-favicon-clip">/);
            assert.match(result.svg, /data-favicon-artwork="true"/);
            assert.match(result.svg, new RegExp(`data-favicon-figure="${figure}"`));
            assert.match(result.dataUrl, /^data:image\/svg\+xml,/);
          }
        }
      }
    }
  }
  assert.equal(count, 512);
});

test("four font choices are vector-only and letter hiding brightens only the guitar figure", async () => {
  const renderedFonts = new Set<string>();
  for (const fontStyle of THEME_FAVICON_FONT_STYLES) {
    const svg = buildThemeFavicon({
      settings: { fontStyle, showLetters: true },
      effectiveTheme: darkPalette,
    }).svg;
    renderedFonts.add(svg);
    assert.match(svg, new RegExp(`data-favicon-font-style="${fontStyle}"`));
    assert.doesNotMatch(svg, /<text|font-family/i);
  }
  assert.equal(renderedFonts.size, 4);

  const studio = await readFile(
    "src/components/admin/favicon-studio.tsx",
    "utf8",
  );
  assert.match(studio, /Homepage banner[^\n]+Exact bold serif GL/);
  assert.match(studio, /Modern[^\n]+Rounded monoline/);
  assert.match(studio, /Original[^\n]+stock GL design/);
  assert.match(studio, /Stencil[^\n]+Bold angular display/);

  const bannerSerif = buildThemeFavicon({
    settings: { fontStyle: "editorial", showLetters: true },
    effectiveTheme: darkPalette,
  }).svg;
  assert.match(bannerSerif, /data-design-reference="homepage-banner"/);
  assert.match(bannerSerif, /transform="translate\(4\.8 47\) scale\(\.76 \.92\)"/);
  assert.doesNotMatch(bannerSerif, /data-favicon-font-style="editorial"[^>]+stroke=/);

  const modern = buildThemeFavicon({
    settings: { fontStyle: "modern", showLetters: true },
    effectiveTheme: darkPalette,
  }).svg;
  const stencil = buildThemeFavicon({
    settings: { fontStyle: "compact", showLetters: true },
    effectiveTheme: darkPalette,
  }).svg;
  assert.match(modern, /data-design-reference="rounded-monoline"/);
  assert.match(stencil, /data-design-reference="angular-stencil"/);
  assert.match(stencil, /stroke-linejoin="bevel"/);

  const withLetters = buildThemeFavicon({
    settings: { showLetters: true },
    effectiveTheme: darkPalette,
  }).svg;
  const withoutLetters = buildThemeFavicon({
    settings: { showLetters: false },
    effectiveTheme: darkPalette,
  }).svg;
  assert.match(withLetters, /data-favicon-monogram="true"/);
  assert.match(withLetters, /data-figure-emphasis="standard"[^>]+opacity="\.34"/);
  assert.doesNotMatch(withoutLetters, /data-favicon-monogram/);
  assert.match(withoutLetters, /data-figure-emphasis="bright"[^>]+opacity="\.94"/);
  const standardPixels = await rasterStats(withLetters, 64);
  const brightPixels = await rasterStats(withoutLetters, 64);
  assert.ok(
    brightPixels.stringLuminance > standardPixels.stringLuminance * 1.35,
    `letterless guitar figure was not visibly brighter (${standardPixels.stringLuminance} -> ${brightPixels.stringLuminance})`,
  );
});

test("every figure keeps exactly six vertical top-to-bottom strings behind vector GL", () => {
  for (const figure of THEME_FAVICON_FIGURES) {
    const svg = buildThemeFavicon({
      settings: {
        shape: "circle",
        figure,
        colorScheme: "theme-field",
      },
      effectiveTheme: darkPalette,
    }).svg;
    const strings = extractStrings(svg);
    assert.equal(strings.length, 6);
    for (const [, , x1, y1, x2, y2] of strings) {
      assert.equal(x1, x2);
      assert.ok(Number(y2) > Number(y1));
    }
    assert.doesNotMatch(svg, /<text|font-family|Georgia|serif/i);
    assert.match(svg, /data-monogram-letter="G"/);
    assert.match(svg, /data-monogram-letter="L"/);
    assert.ok(
      svg.indexOf("data-guitar-string") < svg.indexOf("data-favicon-monogram"),
    );
  }
});

test("each outer shape has distinct mask geometry and transparent outside pixels", () => {
  const defaults = normalizeThemeFaviconSettings(null);
  const circle = buildThemeFavicon({
    settings: { ...defaults, shape: "circle" },
    effectiveTheme: darkPalette,
  }).svg;
  const rounded = buildThemeFavicon({
    settings: { ...defaults, shape: "rounded-square" },
    effectiveTheme: darkPalette,
  }).svg;
  const square = buildThemeFavicon({
    settings: { ...defaults, shape: "square" },
    effectiveTheme: darkPalette,
  }).svg;
  const pick = buildThemeFavicon({
    settings: { ...defaults, shape: "guitar-pick" },
    effectiveTheme: darkPalette,
  }).svg;

  assert.match(circle, /<clipPath[^>]*><circle/);
  assert.match(rounded, /<clipPath[^>]*><rect[^>]+rx="15"/);
  assert.match(square, /<clipPath[^>]*><rect/);
  assert.doesNotMatch(square, /<clipPath[^>]*><rect[^>]+rx=/);
  assert.match(pick, /<clipPath[^>]*><path/);
  assert.match(circle, /r="31\.5"/);
  assert.match(rounded, /x="0\.5" y="0\.5" width="63" height="63"/);
  assert.match(square, /<rect width="64" height="64"/);
  assert.match(pick, /M32 \.5/);
});

test("the real SVG rasterizer produces visible safe-area artwork at browser icon sizes", async () => {
  for (const size of [16, 32] as const) {
    for (const shape of THEME_FAVICON_SHAPES) {
      for (const effectiveTheme of [darkPalette, lightPalette]) {
        const svg = buildThemeFavicon({
          settings: {
            shape,
            figure: "fretboard",
            colorScheme: "dual-halo",
          },
          effectiveTheme,
        }).svg;
        const stats = await rasterStats(svg, size);

        assert.ok(
          stats.visiblePixels > size * size * 0.58,
          `${shape} at ${size}px rendered too little visible artwork`,
        );
        assert.ok(
          stats.opaqueColors >= 3,
          `${shape} at ${size}px lost its theme/monogram color separation`,
        );
        if (shape === "square") {
          assert.ok(
            stats.cornerAlpha.every((alpha) => alpha >= 220),
            `square at ${size}px did not fill its available corners (${stats.cornerAlpha.join(",")})`,
          );
        } else {
          assert.ok(
            stats.cornerAlpha.every((alpha) => alpha <= 32),
            `${shape} at ${size}px escaped its selected mask (${stats.cornerAlpha.join(",")})`,
          );
        }
        assert.ok(
          Object.values(stats.edgeAlphaMax).every((alpha) => alpha > 32),
          `${shape} at ${size}px did not reach every available icon edge (${JSON.stringify(stats.edgeAlphaMax)})`,
        );
      }
    }
  }
});

test("color schemes map only resolved effective theme roles", () => {
  const base = {
    shape: "circle" as const,
    figure: "classic-strings" as const,
  };
  assert.deepEqual(
    resolveThemeFaviconPalette(
      { ...base, colorScheme: "theme-field" },
      darkPalette,
    ),
    {
      field: darkPalette.background,
      monogram: darkPalette.foreground,
      strings: darkPalette.accentAlt,
      detail: darkPalette.accent,
      halo: darkPalette.accent,
    },
  );
  assert.deepEqual(
    resolveThemeFaviconPalette(
      { ...base, colorScheme: "accent-hero" },
      darkPalette,
    ),
    {
      field: darkPalette.accent,
      monogram: "#fffaf2",
      strings: darkPalette.foreground,
      detail: darkPalette.accentAlt,
      halo: darkPalette.accentAlt,
    },
  );
  assert.equal(
    resolveThemeFaviconPalette(
      { ...base, colorScheme: "alternate-hero" },
      lightPalette,
    ).field,
    lightPalette.accentAlt,
  );
  assert.deepEqual(
    resolveThemeFaviconPalette(
      { ...base, colorScheme: "dual-halo" },
      darkPalette,
    ),
    {
      field: darkPalette.background,
      monogram: darkPalette.foreground,
      strings: darkPalette.accentAlt,
      detail: darkPalette.accent,
      halo: darkPalette.accentAlt,
    },
  );
});

test("dark/light switching recolors the same persisted selection", () => {
  const settings = {
    shape: "guitar-pick" as const,
    figure: "soundhole" as const,
    colorScheme: "dual-halo" as const,
  };
  const dark = buildThemeFavicon({ settings, effectiveTheme: darkPalette });
  const light = buildThemeFavicon({ settings, effectiveTheme: lightPalette });
  assert.deepEqual(dark.settings, light.settings);
  assert.notDeepEqual(dark.palette, light.palette);
  assert.notEqual(dark.svg, light.svg);
});

test("legacy and malformed settings/colors receive stable safe defaults", () => {
  assert.deepEqual(normalizeThemeFaviconSettings(null), {
    shape: "circle",
    figure: "classic-strings",
    colorScheme: "theme-field",
    fontStyle: "modern",
    showLetters: true,
  });
  assert.deepEqual(
    normalizeThemeFaviconSettings({
      shape: "hexagon" as never,
      figure: "bass" as never,
      colorScheme: "manual" as never,
      fontStyle: "comic" as never,
      showLetters: "yes" as never,
    }),
    normalizeThemeFaviconSettings(null),
  );
  const palette = normalizeThemeFaviconPalette({
    background: "var(--background)",
    foreground: "currentColor",
    accent: "url(javascript:alert(1))",
    accentAlt: "not-a-color",
  });
  assert.deepEqual(palette, DEFAULT_THEME_FAVICON_PALETTE);
  const svg = buildThemeFavicon({
    settings: null,
    effectiveTheme: palette,
  }).svg;
  assert.doesNotMatch(svg, /var\(|currentColor|javascript:|not-a-color/i);
});

test("backward-compatible helpers delegate to the shared builder", () => {
  assert.equal(
    buildThemeFaviconSvg(darkPalette),
    buildThemeFavicon({ effectiveTheme: darkPalette }).svg,
  );
  assert.equal(
    buildThemeFaviconDataUrl(darkPalette),
    buildThemeFavicon({ effectiveTheme: darkPalette }).dataUrl,
  );
});

test("public controller and static fallback use the shared geometry contract", async () => {
  const [layout, controller, staticIcon, studio, themeStudio] = await Promise.all([
    readFile("src/app/layout.tsx", "utf8"),
    readFile("src/components/ui/dynamic-theme-favicon.tsx", "utf8"),
    readFile("src/app/icon.svg", "utf8"),
    readFile("src/components/admin/favicon-studio.tsx", "utf8"),
    readFile("src/components/admin/theme-studio.tsx", "utf8"),
  ]);
  assert.match(layout, /<DynamicThemeFavicon \/>/);
  assert.match(layout, /id="favicon-first-paint-bootstrap"/);
  assert.match(layout, /themeFaviconFallback/);
  assert.match(controller, /runtimeThemeReady/);
  assert.match(controller, /themeVariablesAppliedEvent/);
  assert.match(controller, /pendingFavicon/);
  assert.match(controller, /buildThemeFavicon\(/);
  assert.match(controller, /--favicon-shape/);
  assert.match(controller, /--favicon-figure/);
  assert.match(controller, /--favicon-color-scheme/);
  assert.match(controller, /--favicon-font-style/);
  assert.match(controller, /--favicon-show-letters/);
  assert.match(controller, /guillermo-lopez-theme-change/);
  assert.match(controller, /MutationObserver/);
  assert.match(controller, /replaceWith\(replacement\)/);
  assert.match(controller, /getComputedStyle/);
  assert.equal(staticIcon.match(/data-guitar-string=/g)?.length, 6);
  assert.doesNotMatch(staticIcon, /<text|font-family|serif/i);
  assert.match(staticIcon, /data-monogram-letter="G"/);
  assert.match(staticIcon, /data-monogram-letter="L"/);
  assert.match(studio, /favicon-show-letters/);
  assert.match(studio, /browserTitle/);
  assert.doesNotMatch(studio, /<strong>Guillermo Lopez Guitar<\/strong>/);
  assert.equal(studio.match(/value: "(?:modern|stock|editorial|compact)"/g)?.length, 4);
  assert.match(themeStudio, /testId="favicon-section"/);
  assert.match(themeStudio, /<details/);
});
