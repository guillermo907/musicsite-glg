import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { DEFAULT_SITE_THEME, themeCssVariables } from "../src/lib/theme-contrast";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const routeMap = JSON.parse(read("hostgator/route-map.json")) as {
  routes: Array<{ methods: string[]; path: string }>;
};

const phpThemeSources = readdirSync(new URL("../hostgator/api/src", import.meta.url))
  .filter((file) => file.endsWith(".php"))
  .map((file) => read(`hostgator/api/src/${file}`))
  .join("\n");

function renderPhpTheme(theme: unknown) {
  const themePath = fileURLToPath(
    new URL("../hostgator/api/src/ThemeStylesheet.php", import.meta.url),
  );
  const encoded = Buffer.from(JSON.stringify(theme), "utf8").toString("base64");
  return execFileSync(
    "php",
    [
      "-r",
      `require $argv[1]; $theme=json_decode(base64_decode($argv[2]), true, 128, JSON_THROW_ON_ERROR); echo GLG\\Hostgator\\ThemeStylesheet::render($theme);`,
      themePath,
      encoded,
    ],
    { encoding: "utf8" },
  );
}

function cssDeclarations(css: string) {
  return Object.fromEntries(
    [...css.matchAll(/^\s*(--[a-z0-9-]+):\s*(.*);$/gim)].map((match) => [match[1], match[2]]),
  );
}

test("first-paint theme: the public CSS endpoint is part of the canonical PHP route contract", () => {
  assert.ok(
    routeMap.routes.some(
      (route) => route.path === "/api/public/theme.css" && route.methods.includes("GET"),
    ),
    "GET /api/public/theme.css must be included in hostgator/route-map.json",
  );

  assert.match(phpThemeSources, /['"]\/api\/public\/theme\.css['"]/);
  assert.match(phpThemeSources, /Content-Type:\s*text\/css;\s*charset=utf-8/i);
});

test("first-paint theme: public CSS supports cheap revalidation and a bodyless 304", () => {
  assert.match(phpThemeSources, /ETag/i);
  assert.match(phpThemeSources, /HTTP_IF_NONE_MATCH/);
  assert.match(phpThemeSources, /\b304\b/);
  assert.match(phpThemeSources, /Cache-Control:[^\n]*(?:public|max-age=0)[^\n]*must-revalidate/i);
  assert.match(
    phpThemeSources,
    /hash\s*\(\s*['"]sha256['"]/i,
    "the stylesheet ETag must be content-derived, not timestamp-derived",
  );
});

test("first-paint theme: the static layout links runtime CSS in head before hydration", () => {
  const layout = read("src/app/layout.tsx");
  const runtimePage = read("src/components/hostgator/runtime-site-page.tsx");

  assert.match(
    layout,
    /<head>[\s\S]*?<link[^>]+(?:href=["']\/api\/public\/theme\.css["'][^>]*rel=["']stylesheet["']|rel=["']stylesheet["'][^>]*href=["']\/api\/public\/theme\.css["'])[^>]*\/>[\s\S]*?<\/head>/,
    "theme.css must be a render-blocking stylesheet in the document head",
  );
  assert.match(
    layout,
    /<head>[\s\S]*?<script[^>]+id=["']theme-mode-bootstrap["'][\s\S]*?<\/head>/,
    "the mode bootstrap must execute from head before the first paint",
  );
  assert.match(layout, /localStorage\.getItem\(["']guillermo-lopez-theme["']\)/);
  assert.match(
    layout,
    /<link[^>]+href=["']\/api\/public\/theme\.css["'][\s\S]*?id=["']favicon-first-paint-bootstrap["']/,
    "the build-time favicon must be suppressed only after the blocking theme request starts",
  );
  assert.match(layout, /localStorage\.getItem\(["']auto-gdl-theme["']\)/);
  assert.match(layout, /controller\.abort\(\),30000/);
  assert.match(layout, /document\.documentElement\.dataset\.theme/);
  assert.doesNotMatch(
    runtimePage,
    /applyThemeVariables\s*\(\s*initialContent\.theme/,
    "hydration must not synchronously overwrite the pre-painted runtime theme with the build fallback",
  );
  assert.match(runtimePage, /runtimeContentReady/);
  assert.match(runtimePage, /document\.documentElement\.dataset\.runtimeContentReady/);
  assert.doesNotMatch(runtimePage, /defaultContent|resolveFallbackRuntimeContentState/);
  assert.match(read("src/app/globals.scss"), /data-public-site[\s\S]*data-shape-preset/);
});

test("first-paint theme: the canonical browser token contract covers both modes and appearance controls", () => {
  const theme = {
    ...DEFAULT_SITE_THEME,
    accent: "#123456",
    accentAlt: "#654321",
    backgroundImage: "/events/dark image.jpg",
    light: {
      ...DEFAULT_SITE_THEME.light,
      accent: "#abcdef",
      accentAlt: "#fedcba",
      backgroundImage: "/events/light image.jpg",
    },
    surface: {
      ...DEFAULT_SITE_THEME.surface,
      wallpaperVisibility: 61,
      surfaceVisibility: 37,
      strongScrim: 91,
      mediumScrim: 52,
      borderRadius: 31,
      borderWidth: 2.5,
      adminBorderWidth: 6,
      blurStrength: 24,
    },
    decorativeShapes: {
      ...DEFAULT_SITE_THEME.decorativeShapes,
      preset: "virtuoso" as const,
      primaryColor: "#0a0b0c",
      secondaryColor: "#d0e0f0",
      intensity: 47,
      animated: false,
      angle: "top-right" as const,
    },
  };
  const variables = themeCssVariables(theme) as Record<string, string>;

  const required = [
    "--dark-accent", "--dark-accent-alt", "--dark-background", "--dark-foreground",
    "--dark-muted", "--dark-line", "--dark-panel", "--dark-panel-strong", "--dark-ink",
    "--light-accent", "--light-accent-alt", "--light-background", "--light-foreground",
    "--light-muted", "--light-line", "--light-panel", "--light-panel-strong", "--light-ink",
    "--theme-wallpaper-dark", "--theme-wallpaper-light", "--theme-wallpaper-opacity",
    "--theme-surface-visibility", "--theme-strong-scrim", "--theme-medium-scrim",
    "--theme-border-radius", "--theme-border-width", "--theme-blur-strength",
    "--shape-primary", "--shape-secondary", "--shape-opacity", "--shape-theme-palette", "--shape-animated",
    "--shape-preset", "--shape-angle", "--favicon-shape", "--favicon-figure",
    "--favicon-color-scheme", "--favicon-font-style", "--favicon-show-letters",
  ];
  for (const property of required) {
    assert.equal(typeof variables[property], "string", property);
  }

  assert.equal(variables["--theme-border-width"], "2.5px");
  assert.equal(variables["--theme-border-radius"], "31px");
  assert.equal(variables["--theme-blur-strength"], "24px");
  assert.equal(variables["--shape-primary"], "#0a0b0c");
  assert.equal(variables["--shape-secondary"], "#d0e0f0");
  assert.equal(variables["--shape-opacity"], "0.47");
  assert.equal(variables["--shape-theme-palette"], "1");
  assert.equal(variables["--shape-animated"], "0");
  assert.equal(variables["--shape-preset"], "virtuoso");
  assert.equal(variables["--shape-angle"], "top-right");
  assert.equal(variables["--favicon-shape"], "circle");
  assert.equal(variables["--favicon-figure"], "classic-strings");
  assert.equal(variables["--favicon-color-scheme"], "theme-field");
  assert.equal(variables["--favicon-font-style"], "modern");
  assert.equal(variables["--favicon-show-letters"], "1");
});

test("first-paint theme: PHP serializer is allowlisted and does not publish admin-only borders", () => {
  assert.doesNotMatch(
    phpThemeSources,
    /--theme-admin-border-width/,
    "admin border width must not be exposed by the public first-paint stylesheet",
  );
  assert.match(
    phpThemeSources,
    /preg_match|filter_var|in_array|allowlist|sanitize|normalized?/i,
    "public CSS serialization must validate values instead of trusting stored strings",
  );
  assert.doesNotMatch(
    phpThemeSources,
    /\$theme\s*\[[^\]]+\]\s*\.\s*['"][;}]/,
    "raw stored values must not be concatenated directly into CSS declarations",
  );
});

test("first-paint theme: PHP and TypeScript serialize the exact same public tokens", () => {
  const theme = {
    ...DEFAULT_SITE_THEME,
    accent: "#3a8470",
    accentAlt: "#bd603f",
    background: "#201b2d",
    backgroundImage: "/events/stage 1.jpg",
    contrast: "editorial" as const,
    light: {
      ...DEFAULT_SITE_THEME.light,
      accent: "#245c78",
      accentAlt: "#9d6c13",
      background: "#f1e9dc",
      backgroundImage: "/events/hotel 2.jpg",
      contrast: "soft" as const,
    },
    surface: {
      ...DEFAULT_SITE_THEME.surface,
      wallpaperVisibility: 63,
      surfaceVisibility: 41,
      strongScrim: 82,
      mediumScrim: 49,
      borderRadius: 19.5,
      borderWidth: 1.25,
      adminBorderWidth: 5.75,
      blurStrength: 12.5,
    },
    decorativeShapes: {
      ...DEFAULT_SITE_THEME.decorativeShapes,
      preset: "virtuoso" as const,
      primaryColor: "#ab502f",
      secondaryColor: "#2a7f73",
      intensity: 43,
      animated: false,
      angle: "top-left" as const,
    },
  };

  const expected = { ...themeCssVariables(theme) } as Record<string, string>;
  delete expected["--theme-admin-border-width"];
  const actual = cssDeclarations(renderPhpTheme(theme));

  assert.deepEqual(actual, expected);
});

test("first-paint theme: malicious stored strings cannot escape into public CSS", () => {
  const attack = `\");}body{display:none}/*<script>alert(1)</script>`;
  const css = renderPhpTheme({
    ...DEFAULT_SITE_THEME,
    accent: attack,
    backgroundImage: `/safe-name.jpg\n${attack}`,
    light: { ...DEFAULT_SITE_THEME.light, backgroundImage: `javascript:${attack}` },
    decorativeShapes: {
      ...DEFAULT_SITE_THEME.decorativeShapes,
      primaryColor: attack,
      secondaryColor: `expression(${attack})`,
      preset: attack,
      angle: attack,
    },
  });

  assert.match(css, /^\/\* Generated from the saved, validated site theme\. \*\/[\s\S]*html:root\s*\{/);
  assert.doesNotMatch(css, /<script|javascript:|expression\(|body\s*\{|display\s*:\s*none/i);
  assert.doesNotMatch(css, /--theme-admin-border-width/);
});
