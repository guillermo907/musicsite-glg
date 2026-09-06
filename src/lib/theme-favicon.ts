import {
  DEFAULT_THEME_FAVICON,
  readableTextColor,
} from "./theme-contrast";
import type {
  ThemeContrastMode,
  ThemeFaviconColorScheme,
  ThemeFaviconFigure,
  ThemeFaviconFontStyle,
  ThemeFaviconSettings,
  ThemeFaviconShape,
} from "./types";

export type ThemeFaviconEffectiveTheme = {
  background: string;
  foreground: string;
  accent: string;
  accentAlt: string;
  contrast?: ThemeContrastMode;
};

export type ResolvedThemeFaviconPalette = {
  field: string;
  monogram: string;
  strings: string;
  detail: string;
  halo: string;
};

export type ThemeFaviconBuildInput = {
  settings?: Partial<ThemeFaviconSettings> | null;
  effectiveTheme?: Partial<ThemeFaviconEffectiveTheme> | null;
};

export type ThemeFaviconBuildResult = {
  settings: ThemeFaviconSettings;
  palette: ResolvedThemeFaviconPalette;
  svg: string;
  dataUrl: string;
};

/** Alias retained for callers from the original dynamic favicon implementation. */
export type ThemeFaviconPalette = ThemeFaviconEffectiveTheme;

export const DEFAULT_THEME_FAVICON_PALETTE: ThemeFaviconEffectiveTheme = {
  background: "#121212",
  foreground: "#fffaf2",
  accent: "#6200ee",
  accentAlt: "#03dac6",
  contrast: "balanced",
};

export const THEME_FAVICON_SHAPES = [
  "circle",
  "rounded-square",
  "square",
  "guitar-pick",
] as const satisfies readonly ThemeFaviconShape[];

export const THEME_FAVICON_FIGURES = [
  "classic-strings",
  "soundhole",
  "fretboard",
  "bridge-strings",
] as const satisfies readonly ThemeFaviconFigure[];

export const THEME_FAVICON_COLOR_SCHEMES = [
  "theme-field",
  "accent-hero",
  "alternate-hero",
  "dual-halo",
] as const satisfies readonly ThemeFaviconColorScheme[];

export const THEME_FAVICON_FONT_STYLES = [
  "modern",
  "stock",
  "editorial",
  "compact",
] as const satisfies readonly ThemeFaviconFontStyle[];

const resolvedHexPattern = /^#[\da-f]{6}$/i;
const shapeSet = new Set<ThemeFaviconShape>(THEME_FAVICON_SHAPES);
const figureSet = new Set<ThemeFaviconFigure>(THEME_FAVICON_FIGURES);
const colorSchemeSet = new Set<ThemeFaviconColorScheme>(
  THEME_FAVICON_COLOR_SCHEMES,
);
const fontStyleSet = new Set<ThemeFaviconFontStyle>(
  THEME_FAVICON_FONT_STYLES,
);
const contrastModeSet = new Set<ThemeContrastMode>([
  "soft",
  "balanced",
  "high",
  "editorial",
]);
const clipId = "theme-favicon-clip";

export function resolvedFaviconColor(value: unknown, fallback: string): string {
  const candidate = String(value ?? "").trim();
  const safeFallback = resolvedHexPattern.test(fallback)
    ? fallback.toLowerCase()
    : "#121212";

  return resolvedHexPattern.test(candidate)
    ? candidate.toLowerCase()
    : safeFallback;
}

export function normalizeThemeFaviconPalette(
  value: Partial<ThemeFaviconEffectiveTheme> | null | undefined,
): ThemeFaviconEffectiveTheme {
  return {
    background: resolvedFaviconColor(
      value?.background,
      DEFAULT_THEME_FAVICON_PALETTE.background,
    ),
    foreground: resolvedFaviconColor(
      value?.foreground,
      DEFAULT_THEME_FAVICON_PALETTE.foreground,
    ),
    accent: resolvedFaviconColor(
      value?.accent,
      DEFAULT_THEME_FAVICON_PALETTE.accent,
    ),
    accentAlt: resolvedFaviconColor(
      value?.accentAlt,
      DEFAULT_THEME_FAVICON_PALETTE.accentAlt,
    ),
    contrast: contrastModeSet.has(value?.contrast as ThemeContrastMode)
      ? value?.contrast
      : DEFAULT_THEME_FAVICON_PALETTE.contrast,
  };
}

export function normalizeThemeFaviconSettings(
  value: Partial<ThemeFaviconSettings> | null | undefined,
): ThemeFaviconSettings {
  return {
    shape: shapeSet.has(value?.shape as ThemeFaviconShape)
      ? (value?.shape as ThemeFaviconShape)
      : DEFAULT_THEME_FAVICON.shape,
    figure: figureSet.has(value?.figure as ThemeFaviconFigure)
      ? (value?.figure as ThemeFaviconFigure)
      : DEFAULT_THEME_FAVICON.figure,
    colorScheme: colorSchemeSet.has(
      value?.colorScheme as ThemeFaviconColorScheme,
    )
      ? (value?.colorScheme as ThemeFaviconColorScheme)
      : DEFAULT_THEME_FAVICON.colorScheme,
    fontStyle: fontStyleSet.has(value?.fontStyle as ThemeFaviconFontStyle)
      ? (value?.fontStyle as ThemeFaviconFontStyle)
      : DEFAULT_THEME_FAVICON.fontStyle,
    showLetters:
      typeof value?.showLetters === "boolean"
        ? value.showLetters
        : DEFAULT_THEME_FAVICON.showLetters,
  };
}

export function resolveThemeFaviconPalette(
  settingsValue: Partial<ThemeFaviconSettings> | null | undefined,
  themeValue: Partial<ThemeFaviconEffectiveTheme> | null | undefined,
): ResolvedThemeFaviconPalette {
  const settings = normalizeThemeFaviconSettings(settingsValue);
  const theme = normalizeThemeFaviconPalette(themeValue);

  if (settings.colorScheme === "accent-hero") {
    return {
      field: theme.accent,
      monogram: resolvedFaviconColor(
        readableTextColor(theme.accent),
        theme.foreground,
      ),
      strings: theme.foreground,
      detail: theme.accentAlt,
      halo: theme.accentAlt,
    };
  }

  if (settings.colorScheme === "alternate-hero") {
    return {
      field: theme.accentAlt,
      monogram: resolvedFaviconColor(
        readableTextColor(theme.accentAlt),
        theme.foreground,
      ),
      strings: theme.foreground,
      detail: theme.accent,
      halo: theme.accent,
    };
  }

  return {
    field: theme.background,
    monogram: theme.foreground,
    strings: theme.accentAlt,
    detail: theme.accent,
    halo:
      settings.colorScheme === "dual-halo" ? theme.accentAlt : theme.accent,
  };
}

function shapeElement(shape: ThemeFaviconShape, attributes = "") {
  if (shape === "circle") {
    return `<circle cx="32" cy="32" r="31.5" ${attributes}/>`;
  }

  if (shape === "rounded-square") {
    return `<rect x="0.5" y="0.5" width="63" height="63" rx="15" ${attributes}/>`;
  }

  if (shape === "square") {
    return `<rect width="64" height="64" ${attributes}/>`;
  }

  return `<path d="M32 .5C49 .5 63 6.9 62.4 20C61.8 34.2 46.7 56.7 32 63.5C17.3 56.7 2.2 34.2 1.6 20C1 6.9 15 .5 32 .5Z" ${attributes}/>`;
}

function stringLines(endY: number) {
  return [5, 15.8, 26.6, 37.4, 48.2, 59]
    .map(
      (x, index) =>
        `<line data-guitar-string="${index + 1}" x1="${x}" y1="1" x2="${x}" y2="${endY}"/>`,
    )
    .join("");
}

function buildFigure(
  figure: ThemeFaviconFigure,
  palette: ResolvedThemeFaviconPalette,
  showLetters: boolean,
) {
  const emphasis = showLetters ? "standard" : "bright";
  const stringsOpacity = showLetters ? ".34" : ".94";
  const stringsWidth = showLetters ? "1.2" : "2";
  const detailOpacity = (standard: string) => showLetters ? standard : ".88";
  const stringGroup = (endY = 58) =>
    `<g data-favicon-strings="true" data-figure-emphasis="${emphasis}" stroke="${palette.strings}" stroke-width="${stringsWidth}" stroke-linecap="round" opacity="${stringsOpacity}">${stringLines(endY)}</g>`;

  if (figure === "soundhole") {
    return `<g data-favicon-figure="soundhole" fill="none" stroke="${palette.detail}" opacity="${detailOpacity(".28")}"><circle cx="32" cy="32" r="19" stroke-width="2.6"/><circle cx="32" cy="32" r="15" stroke-width="1.2"/></g>${stringGroup(63)}`;
  }

  if (figure === "fretboard") {
    return `<g data-favicon-figure="fretboard" stroke="${palette.detail}" stroke-width="1.25" opacity="${detailOpacity(".25")}"><path d="M2 10H62M2 21H62M2 32H62M2 43H62M2 54H62"/></g>${stringGroup(63)}`;
  }

  if (figure === "bridge-strings") {
    const bridgePins = [5, 15.8, 26.6, 37.4, 48.2, 59]
      .map((x) => `<circle cx="${x}" cy="52" r="1.45"/>`)
      .join("");
    return `${stringGroup(51)}<g data-favicon-figure="bridge-strings" fill="${palette.detail}" opacity="${detailOpacity(".48")}"><rect x="2" y="49" width="60" height="6" rx="3"/>${bridgePins}</g>`;
  }

  return `<g data-favicon-figure="classic-strings">${stringGroup(63)}</g>`;
}

function buildMonogram(
  fontStyle: ThemeFaviconFontStyle,
  palette: ResolvedThemeFaviconPalette,
) {
  if (fontStyle === "stock") {
    return `<g data-favicon-monogram="true" data-favicon-font-style="stock" transform="translate(-4.8 -11.2) scale(1.15 1.35)" fill="none" stroke="${palette.monogram}" stroke-width="5.2" stroke-linecap="square" stroke-linejoin="miter"><path data-monogram-letter="G" d="M29 22C26.5 19.5 23.8 18.5 20.4 18.5C13.5 18.5 9 23.9 9 32S13.5 45.5 20.4 45.5C24.7 45.5 27.8 43.3 29.5 40V33H21.5"/><path data-monogram-letter="L" d="M39 18.5V45.5H55"/></g>`;
  }

  if (fontStyle === "editorial") {
    return `<g data-favicon-monogram="true" data-favicon-font-style="editorial" data-design-reference="homepage-banner" fill="${palette.monogram}" transform="translate(4.8 47) scale(.76 .92)"><path data-monogram-letter="G" d="M38.648-13.523c-.484.047-.914.101-1.289.164s-.844.188-1.406.375c-.641.203-1.063.539-1.266 1.008-.203.461-.305.953-.305 1.477v3.867c0 .781.008 1.41.023 1.887.016.477.039 1.066.07 1.77-1.563.938-3.871 1.82-6.926 2.648C24.496.5 21.688.914 19.125.914c-2.406 0-4.664-.367-6.773-1.102-2.109-.734-3.961-1.836-5.555-3.305-1.594-1.453-2.848-3.258-3.762-5.414-.914-2.156-1.371-4.625-1.371-7.406 0-2.594.43-4.992 1.289-7.195.859-2.203 2.102-4.102 3.727-5.695 1.594-1.578 3.535-2.797 5.824-3.656 2.289-.859 4.824-1.289 7.605-1.289 1.891 0 3.641.23 5.25.691 1.609.461 2.938.957 3.984 1.488l1.453-1.289h2.039l.211 12.141h-2.063c-1.188-3.641-2.609-6.344-4.266-8.109-1.656-1.766-3.75-2.648-6.281-2.648-3 0-5.316 1.313-6.949 3.938-1.633 2.625-2.449 6.242-2.449 10.852 0 4.891.801 8.719 2.402 11.484 1.602 2.766 3.871 4.148 6.809 4.148 1.375 0 2.598-.207 3.668-.621 1.07-.414 1.902-.895 2.496-1.441v-6.75c0-.563-.102-1.035-.305-1.418-.203-.383-.609-.715-1.219-.996-.469-.219-1.055-.398-1.758-.539-.703-.141-1.289-.242-1.758-.305v-1.828h17.273Z"/><path data-monogram-letter="L" transform="translate(38.75)" d="M32.906-10.664 32.25 0H1.617v-1.828c.547-.047 1.188-.121 1.922-.223.734-.102 1.219-.199 1.453-.293.563-.219.953-.523 1.172-.914.219-.391.328-.891.328-1.5v-23.461c0-.563-.086-1.027-.258-1.395-.172-.367-.586-.699-1.242-.996-.484-.219-1.066-.395-1.746-.527-.68-.133-1.223-.23-1.629-.293v-1.828h18.258v1.828c-.5.047-1.09.113-1.77.199-.68.086-1.27.207-1.77.363-.609.203-1.016.52-1.219.949-.203.43-.305.918-.305 1.465v21.867c0 1.031.07 1.844.211 2.438.141.594.414 1.031.82 1.313.406.297.973.488 1.699.574.727.086 1.73.129 3.012.129 1.25 0 2.465-.074 3.645-.223 1.18-.148 2.027-.473 2.543-.973.797-.797 1.613-1.918 2.449-3.363.836-1.445 1.504-2.77 2.004-3.973Z"/></g>`;
  }

  if (fontStyle === "compact") {
    return `<g data-favicon-monogram="true" data-favicon-font-style="compact" data-design-reference="angular-stencil" transform="translate(-4.8 -11.2) scale(1.15 1.35)" fill="none" stroke="${palette.monogram}" stroke-width="5.4" stroke-linecap="square" stroke-linejoin="bevel"><path data-monogram-letter="G" d="M28 22L24 18.5H16L10.5 24V40L16 45.5H24L29 41V33H21.5"/><path data-monogram-letter="L" d="M39 18.5V45.5H54.5"/><path d="M39 31H44" stroke-width="2.2"/></g>`;
  }

  return `<g data-favicon-monogram="true" data-favicon-font-style="modern" data-design-reference="rounded-monoline" transform="translate(-4.8 -11.2) scale(1.15 1.35)" fill="none" stroke="${palette.monogram}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path data-monogram-letter="G" d="M29.5 23.5C27.3 20.4 24.4 19 20.5 19C13.8 19 9.5 24.2 9.5 32S13.8 45 20.5 45C25.8 45 29.5 41.6 29.5 36.9V33H21.5"/><path data-monogram-letter="L" d="M39.5 19V40.5C39.5 43.5 41 45 44 45H54.5"/></g>`;
}

function buildSvg(
  settings: ThemeFaviconSettings,
  palette: ResolvedThemeFaviconPalette,
) {
  const dualHalo =
    settings.colorScheme === "dual-halo"
      ? `<circle data-favicon-halo="primary" cx="15" cy="12" r="35" fill="${palette.detail}" opacity=".25"/><circle data-favicon-halo="secondary" cx="54" cy="54" r="30" fill="${palette.halo}" opacity=".20"/>`
      : `<circle data-favicon-halo="primary" cx="15" cy="12" r="35" fill="${palette.halo}" opacity=".18"/>`;

  const monogram = settings.showLetters
    ? buildMonogram(settings.fontStyle, palette)
    : "";
  const detailWidth = settings.showLetters ? "2.8" : "3.6";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Guillermo Lopez Guitar favicon"><defs><clipPath id="${clipId}">${shapeElement(settings.shape)}</clipPath></defs><g data-favicon-artwork="true" data-favicon-show-letters="${settings.showLetters}" clip-path="url(#${clipId})">${shapeElement(settings.shape, `data-favicon-field="true" fill="${palette.field}"`)}${dualHalo}${buildFigure(settings.figure, palette, settings.showLetters)}${monogram}<path data-favicon-detail="true" d="M10 57H54" fill="none" stroke="${palette.detail}" stroke-width="${detailWidth}" stroke-linecap="round"/></g></svg>`;
}

export function buildThemeFavicon(
  input: ThemeFaviconBuildInput,
): ThemeFaviconBuildResult {
  const settings = normalizeThemeFaviconSettings(input.settings);
  const palette = resolveThemeFaviconPalette(
    settings,
    input.effectiveTheme,
  );
  const svg = buildSvg(settings, palette);

  return {
    settings,
    palette,
    svg,
    dataUrl: `data:image/svg+xml,${encodeURIComponent(svg)}`,
  };
}

/** Backward-compatible helpers use the new shared builder and its default settings. */
export function buildThemeFaviconSvg(
  value: Partial<ThemeFaviconEffectiveTheme>,
): string {
  return buildThemeFavicon({ effectiveTheme: value }).svg;
}

export function buildThemeFaviconDataUrl(
  value: Partial<ThemeFaviconEffectiveTheme>,
): string {
  return buildThemeFavicon({ effectiveTheme: value }).dataUrl;
}
