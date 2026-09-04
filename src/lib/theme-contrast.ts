import type {
  DecorativeShapePreset,
  DecorativeShapeSettings,
  RadianceAnglePreset,
  SiteTheme,
  ThemeContrastMode,
  ThemeFaviconColorScheme,
  ThemeFaviconFigure,
  ThemeFaviconFontStyle,
  ThemeFaviconSettings,
  ThemeFaviconShape,
  ThemeSettings,
  ThemeSurfaceSettings
} from "./types";

type Rgb = { r: number; g: number; b: number };

export type ThemeContrastPolicy = {
  text: number;
  muted: number;
  accent: number;
  buttonText: number;
  line: number;
  targetLabel: string;
};

export type ThemeTokens = {
  foreground: string;
  muted: string;
  line: string;
  panel: string;
  panelStrong: string;
};

export type ThemeAdjustments = {
  accent: boolean;
  accentAlt: boolean;
  background: boolean;
};

export type NormalizedPalette = ThemeSettings &
  ThemeTokens & {
    ink: string;
    adjustments: ThemeAdjustments;
  };

export type NormalizedSiteTheme = NormalizedPalette & {
  light: NormalizedPalette;
  surface: ThemeSurfaceSettings;
  decorativeShapes: DecorativeShapeSettings;
  favicon: ThemeFaviconSettings;
};

export const DEFAULT_THEME_SURFACE: ThemeSurfaceSettings = {
  wallpaperVisibility: 56,
  surfaceVisibility: 42,
  strongScrim: 84,
  mediumScrim: 58,
  borderRadius: 22,
  borderWidth: 1,
  adminBorderWidth: 1,
  blurStrength: 14
};

export const radianceAnglePresets = new Set<RadianceAnglePreset>([
  "bottom-center",
  "bottom-left",
  "bottom-right",
  "top-center",
  "top-left",
  "top-right"
]);

export const DEFAULT_DECORATIVE_SHAPES: DecorativeShapeSettings = {
  preset: "radiance",
  primaryColor: "#ff5c35",
  secondaryColor: "#36e6d1",
  intensity: 72,
  useThemePalette: true,
  animated: true,
  angle: "bottom-center"
};

export const DEFAULT_THEME_FAVICON: ThemeFaviconSettings = {
  shape: "circle",
  figure: "classic-strings",
  colorScheme: "theme-field",
  fontStyle: "modern",
  showLetters: true
};

export const DEFAULT_SITE_THEME: SiteTheme = {
  accent: "#6200ee",
  accentAlt: "#03dac6",
  background: "#121212",
  backgroundImage: "",
  contrast: "balanced",
  surface: DEFAULT_THEME_SURFACE,
  decorativeShapes: DEFAULT_DECORATIVE_SHAPES,
  favicon: DEFAULT_THEME_FAVICON,
  light: {
    accent: "#6200ee",
    accentAlt: "#018786",
    background: "#ffffff",
    backgroundImage: "",
    contrast: "editorial"
  }
};

const contrastModes = new Set<ThemeContrastMode>(["soft", "balanced", "high", "editorial"]);
const decorativeShapePresets = new Set<DecorativeShapePreset>([
  "fretwork",
  "radiance",
  "refraction",
  "strata",
  "silk",
  "polyphony",
  "tremolo",
  "virtuoso"
]);
const themeFaviconShapes = new Set<ThemeFaviconShape>([
  "circle",
  "rounded-square",
  "square",
  "guitar-pick"
]);
const themeFaviconFigures = new Set<ThemeFaviconFigure>([
  "classic-strings",
  "soundhole",
  "fretboard",
  "bridge-strings"
]);
const themeFaviconColorSchemes = new Set<ThemeFaviconColorScheme>([
  "theme-field",
  "accent-hero",
  "alternate-hero",
  "dual-halo"
]);
const themeFaviconFontStyles = new Set<ThemeFaviconFontStyle>([
  "modern",
  "stock",
  "editorial",
  "compact"
]);
const legacyDecorativeShapePresets: Record<string, DecorativeShapePreset> = {
  natural: "silk",
  cadence: "strata",
  harmonics: "strata",
  orbit: "silk"
};
const lightText = "#fffaf2";
const darkText = "#130f0c";
const dataUrlLimit = 700_000;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

function clampChannel(value: number) {
  return Math.round(clamp(value, 0, 255));
}

function toHex({ r, g, b }: Rgb) {
  return `#${[r, g, b]
    .map((channelValue) => clampChannel(channelValue).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function normalizeHex(value: unknown, fallback = DEFAULT_SITE_THEME.background) {
  const raw = String(value ?? "")
    .trim()
    .replace(/^#/, "");
  const expanded =
    raw.length === 3
      ? raw
          .split("")
          .map((character) => character + character)
          .join("")
      : raw;

  return /^[\da-fA-F]{6}$/.test(expanded) ? `#${expanded.toLowerCase()}` : fallback;
}

export function getRgb(value: unknown): Rgb {
  const number = Number.parseInt(normalizeHex(value).slice(1), 16);

  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255
  };
}

function channel(value: number) {
  const normalized = value / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

export function luminance(value: unknown) {
  const { r, g, b } = getRgb(value);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(first: unknown, second: unknown) {
  const lighter = Math.max(luminance(first), luminance(second));
  const darker = Math.min(luminance(first), luminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

function mix(first: string, second: string, amount: number) {
  const from = getRgb(first);
  const to = getRgb(second);
  const clampedAmount = clamp(amount, 0, 1);

  return toHex({
    r: from.r + (to.r - from.r) * clampedAmount,
    g: from.g + (to.g - from.g) * clampedAmount,
    b: from.b + (to.b - from.b) * clampedAmount
  });
}

function ensureContrast(color: string, background: string, minimum: number, target: string) {
  let candidate = color;

  for (let index = 0; index <= 24; index += 1) {
    if (contrastRatio(candidate, background) >= minimum) {
      return candidate;
    }

    candidate = mix(candidate, target, 0.16);
  }

  return target;
}

export function readableTextColor(background: unknown) {
  const safeBackground = normalizeHex(background);
  return contrastRatio(lightText, safeBackground) >= contrastRatio(darkText, safeBackground)
    ? lightText
    : darkText;
}

function normalizeContrast(value: unknown, fallback: ThemeContrastMode) {
  return contrastModes.has(value as ThemeContrastMode) ? (value as ThemeContrastMode) : fallback;
}

function normalizeNumber(value: unknown, fallback: number, minimum: number, maximum: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, minimum, maximum) : fallback;
}

export function normalizeThemeSurface(value: unknown): ThemeSurfaceSettings {
  const surface = value && typeof value === "object" ? (value as Partial<ThemeSurfaceSettings>) : {};

  return {
    wallpaperVisibility: normalizeNumber(
      surface.wallpaperVisibility,
      DEFAULT_THEME_SURFACE.wallpaperVisibility,
      0,
      100
    ),
    surfaceVisibility: normalizeNumber(
      surface.surfaceVisibility,
      DEFAULT_THEME_SURFACE.surfaceVisibility,
      0,
      100
    ),
    strongScrim: normalizeNumber(surface.strongScrim, DEFAULT_THEME_SURFACE.strongScrim, 0, 100),
    mediumScrim: normalizeNumber(surface.mediumScrim, DEFAULT_THEME_SURFACE.mediumScrim, 0, 100),
    borderRadius: normalizeNumber(surface.borderRadius, DEFAULT_THEME_SURFACE.borderRadius, 0, 40),
    borderWidth: normalizeNumber(surface.borderWidth, DEFAULT_THEME_SURFACE.borderWidth, 0, 6),
    adminBorderWidth: normalizeNumber(
      surface.adminBorderWidth,
      DEFAULT_THEME_SURFACE.adminBorderWidth,
      0,
      6
    ),
    blurStrength: normalizeNumber(surface.blurStrength, DEFAULT_THEME_SURFACE.blurStrength, 0, 40)
  };
}

export function normalizeThemeFavicon(value: unknown): ThemeFaviconSettings {
  const favicon =
    value && typeof value === "object"
      ? (value as Partial<ThemeFaviconSettings>)
      : {};

  return {
    shape: themeFaviconShapes.has(favicon.shape as ThemeFaviconShape)
      ? (favicon.shape as ThemeFaviconShape)
      : DEFAULT_THEME_FAVICON.shape,
    figure: themeFaviconFigures.has(favicon.figure as ThemeFaviconFigure)
      ? (favicon.figure as ThemeFaviconFigure)
      : DEFAULT_THEME_FAVICON.figure,
    colorScheme: themeFaviconColorSchemes.has(
      favicon.colorScheme as ThemeFaviconColorScheme
    )
      ? (favicon.colorScheme as ThemeFaviconColorScheme)
      : DEFAULT_THEME_FAVICON.colorScheme,
    fontStyle: themeFaviconFontStyles.has(favicon.fontStyle as ThemeFaviconFontStyle)
      ? (favicon.fontStyle as ThemeFaviconFontStyle)
      : DEFAULT_THEME_FAVICON.fontStyle,
    showLetters:
      typeof favicon.showLetters === "boolean"
        ? favicon.showLetters
        : DEFAULT_THEME_FAVICON.showLetters
  };
}

export function normalizeDecorativeShapes(value: unknown): DecorativeShapeSettings {
  const shapes =
    value && typeof value === "object"
      ? (value as Partial<DecorativeShapeSettings>)
      : {};
  const rawPreset = typeof shapes.preset === "string" ? shapes.preset : "";
  const preset = decorativeShapePresets.has(rawPreset as DecorativeShapePreset)
    ? (rawPreset as DecorativeShapePreset)
    : legacyDecorativeShapePresets[rawPreset] ?? DEFAULT_DECORATIVE_SHAPES.preset;

  return {
    preset,
    primaryColor: normalizeHex(
      shapes.primaryColor,
      DEFAULT_DECORATIVE_SHAPES.primaryColor
    ),
    secondaryColor: normalizeHex(
      shapes.secondaryColor,
      DEFAULT_DECORATIVE_SHAPES.secondaryColor
    ),
    intensity: normalizeNumber(
      shapes.intensity,
      DEFAULT_DECORATIVE_SHAPES.intensity,
      0,
      100
    ),
    useThemePalette:
      typeof shapes.useThemePalette === "boolean"
        ? shapes.useThemePalette
        : (DEFAULT_DECORATIVE_SHAPES.useThemePalette ?? true),
    animated: typeof shapes.animated === "boolean" ? shapes.animated : (DEFAULT_DECORATIVE_SHAPES.animated ?? true),
    angle: radianceAnglePresets.has(shapes.angle as RadianceAnglePreset)
      ? (shapes.angle as RadianceAnglePreset)
      : "bottom-center"
  };
}

export function sanitizeWallpaperUrl(value: unknown) {
  const raw = String(value ?? "").trim();

  if (!raw) {
    return "";
  }

  if (
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !/[\u0000-\u001f\u007f]/.test(raw)
  ) {
    return raw;
  }

  if (/^https:\/\/\S+$/i.test(raw)) {
    return raw;
  }

  if (
    raw.length <= dataUrlLimit &&
    /^data:image\/(?:avif|jpeg|jpg|png|webp);base64,[\da-z+/=]+$/i.test(raw)
  ) {
    return raw;
  }

  return "";
}

function normalizePaletteForStorage(
  value: unknown,
  fallback: ThemeSettings
): ThemeSettings {
  const palette = value && typeof value === "object" ? (value as Partial<ThemeSettings>) : {};

  return {
    accent: normalizeHex(palette.accent, fallback.accent),
    accentAlt: normalizeHex(palette.accentAlt, fallback.accentAlt),
    background: normalizeHex(palette.background, fallback.background),
    backgroundImage: sanitizeWallpaperUrl(palette.backgroundImage),
    contrast: normalizeContrast(palette.contrast, fallback.contrast)
  };
}

export function normalizeThemeForStorage(value: unknown): SiteTheme {
  const theme = value && typeof value === "object" ? (value as Partial<SiteTheme>) : {};

  return {
    ...normalizePaletteForStorage(theme, DEFAULT_SITE_THEME),
    surface: normalizeThemeSurface(theme.surface),
    decorativeShapes: normalizeDecorativeShapes(theme.decorativeShapes),
    favicon: normalizeThemeFavicon(theme.favicon),
    light: normalizePaletteForStorage(theme.light, DEFAULT_SITE_THEME.light)
  };
}

export function getThemeContrastPolicy(contrast: ThemeContrastMode): ThemeContrastPolicy {
  if (contrast === "balanced") {
    return {
      text: 5.5,
      muted: 5.5,
      accent: 3,
      buttonText: 5.5,
      line: 3,
      targetLabel: "Enhanced 5.5:1"
    };
  }

  if (contrast === "high") {
    return {
      text: 7,
      muted: 7,
      accent: 4.5,
      buttonText: 7,
      line: 4.5,
      targetLabel: "AAA"
    };
  }

  return {
    text: 4.5,
    muted: 4.5,
    accent: 3,
    buttonText: 4.5,
    line: 3,
    targetLabel: "AA"
  };
}

function effectiveBackground(
  rawBackground: string,
  mode: "dark" | "light",
  policy: ThemeContrastPolicy
) {
  const foreground = mode === "light" ? darkText : lightText;
  const paletteAnchor = mode === "light" ? lightText : darkText;

  return ensureContrast(rawBackground, foreground, policy.text, paletteAnchor);
}

function repairAccent(
  rawAccent: string,
  background: string,
  policy: ThemeContrastPolicy
) {
  const candidates: string[] = [];

  for (let step = 0; step <= 40; step += 1) {
    const amount = step / 40;
    candidates.push(mix(rawAccent, lightText, amount), mix(rawAccent, darkText, amount));
  }

  return (
    candidates.find(
      (candidate) =>
        contrastRatio(candidate, background) >= policy.accent &&
        contrastRatio(readableTextColor(candidate), candidate) >= policy.buttonText
    ) ?? readableTextColor(background)
  );
}

function paletteStrength(contrast: ThemeContrastMode) {
  if (contrast === "soft") {
    return { mutedMix: 0.2, panelMix: 0.07, strongMix: 0.12 };
  }

  if (contrast === "high") {
    return { mutedMix: 0.08, panelMix: 0.14, strongMix: 0.2 };
  }

  if (contrast === "editorial") {
    return { mutedMix: 0.12, panelMix: 0.11, strongMix: 0.17 };
  }

  return { mutedMix: 0.14, panelMix: 0.1, strongMix: 0.15 };
}

export function normalizeThemePalette(
  value: unknown,
  fallback: ThemeSettings,
  mode: "dark" | "light"
): NormalizedPalette {
  const raw = normalizePaletteForStorage(value, fallback);
  const policy = getThemeContrastPolicy(raw.contrast);
  const background = effectiveBackground(raw.background, mode, policy);
  const foreground = mode === "light" ? darkText : lightText;
  const strength = paletteStrength(raw.contrast);
  const mutedSeed = mix(foreground, background, strength.mutedMix);
  const muted = ensureContrast(mutedSeed, background, policy.muted, foreground);
  const accent = repairAccent(raw.accent, background, policy);
  const accentAlt = repairAccent(raw.accentAlt, background, policy);
  const ink = readableTextColor(accent);
  const panel = ensureContrast(
    mix(background, foreground, strength.panelMix),
    foreground,
    policy.text,
    background
  );
  const panelStrong = ensureContrast(
    mix(background, foreground, strength.strongMix),
    foreground,
    policy.text,
    background
  );
  const line = ensureContrast(
    mix(background, foreground, 0.18),
    background,
    policy.line,
    foreground
  );

  return {
    ...raw,
    accent,
    accentAlt,
    background,
    foreground,
    muted,
    line,
    panel,
    panelStrong,
    ink,
    adjustments: {
      accent: accent !== raw.accent,
      accentAlt: accentAlt !== raw.accentAlt,
      background: background !== raw.background
    }
  };
}

export function normalizeSiteTheme(value: unknown): NormalizedSiteTheme {
  const stored = normalizeThemeForStorage(value);

  return {
    ...normalizeThemePalette(stored, DEFAULT_SITE_THEME, "dark"),
    light: normalizeThemePalette(stored.light, DEFAULT_SITE_THEME.light, "light"),
    surface: stored.surface,
    decorativeShapes: stored.decorativeShapes,
    favicon: stored.favicon
  };
}

function cssUrl(value: string) {
  if (!value) {
    return "none";
  }

  return `url("${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}")`;
}

export function themeCssVariables(value: unknown) {
  const stored = normalizeThemeForStorage(value);
  const normalized = normalizeSiteTheme(stored);
  const surface = normalized.surface;
  const decorativeShapes = normalized.decorativeShapes;

  return {
    "--dark-accent": normalized.accent,
    "--dark-accent-alt": normalized.accentAlt,
    "--dark-background": normalized.background,
    "--dark-foreground": normalized.foreground,
    "--dark-muted": normalized.muted,
    "--dark-line": normalized.line,
    "--dark-panel": normalized.panel,
    "--dark-panel-strong": normalized.panelStrong,
    "--dark-ink": normalized.ink,
    "--light-accent": normalized.light.accent,
    "--light-accent-alt": normalized.light.accentAlt,
    "--light-background": normalized.light.background,
    "--light-foreground": normalized.light.foreground,
    "--light-muted": normalized.light.muted,
    "--light-line": normalized.light.line,
    "--light-panel": normalized.light.panel,
    "--light-panel-strong": normalized.light.panelStrong,
    "--light-ink": normalized.light.ink,
    "--theme-wallpaper-dark": cssUrl(stored.backgroundImage),
    "--theme-wallpaper-light": cssUrl(stored.light.backgroundImage),
    "--theme-wallpaper-opacity": String(surface.wallpaperVisibility / 100),
    "--theme-surface-visibility": `${surface.surfaceVisibility}%`,
    "--theme-strong-scrim": `${surface.strongScrim}%`,
    "--theme-medium-scrim": `${surface.mediumScrim}%`,
    "--theme-border-radius": `${surface.borderRadius}px`,
    "--theme-border-width": `${surface.borderWidth}px`,
    "--theme-admin-border-width": `${surface.adminBorderWidth}px`,
    "--theme-blur-strength": `${surface.blurStrength}px`,
    "--shape-primary": decorativeShapes.primaryColor,
    "--shape-secondary": decorativeShapes.secondaryColor,
    "--shape-opacity": String(decorativeShapes.intensity / 100),
    "--shape-theme-palette": decorativeShapes.useThemePalette !== false ? "1" : "0",
    "--shape-animated": decorativeShapes.animated !== false ? "1" : "0",
    "--shape-preset": decorativeShapes.preset,
    "--shape-angle": decorativeShapes.angle ?? "bottom-center",
    "--favicon-shape": stored.favicon.shape,
    "--favicon-figure": stored.favicon.figure,
    "--favicon-color-scheme": stored.favicon.colorScheme,
    "--favicon-font-style": stored.favicon.fontStyle,
    "--favicon-show-letters": stored.favicon.showLetters ? "1" : "0"
  };
}

export function publicThemeCssVariables(value: unknown) {
  return Object.fromEntries(
    Object.entries(themeCssVariables(value)).filter(
      ([property]) => property !== "--theme-admin-border-width"
    )
  );
}

export function contrastGrade(ratio: number) {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "Large text only";
  return "Needs adjustment";
}
