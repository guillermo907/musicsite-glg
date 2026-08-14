import type {
  DecorativeShapePreset,
  DecorativeShapeSettings,
  SiteTheme,
  ThemeContrastMode,
  ThemeSettings,
  ThemeSurfaceSettings
} from "./types";

type Rgb = { r: number; g: number; b: number };
type Hsl = { h: number; s: number; l: number };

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
};

export const DEFAULT_THEME_SURFACE: ThemeSurfaceSettings = {
  wallpaperVisibility: 56,
  surfaceVisibility: 42,
  strongScrim: 84,
  mediumScrim: 58,
  borderRadius: 22,
  borderWidth: 1,
  blurStrength: 14
};

export const DEFAULT_DECORATIVE_SHAPES: DecorativeShapeSettings = {
  preset: "natural",
  primaryColor: "#ff5c35",
  secondaryColor: "#36e6d1",
  intensity: 72
};

export const DEFAULT_SITE_THEME: SiteTheme = {
  accent: "#6200ee",
  accentAlt: "#03dac6",
  background: "#121212",
  backgroundImage: "",
  contrast: "balanced",
  surface: DEFAULT_THEME_SURFACE,
  decorativeShapes: DEFAULT_DECORATIVE_SHAPES,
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
  "natural",
  "orbit",
  "cadence",
  "fretwork"
]);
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

function normalizeHue(hue: number) {
  return ((hue % 360) + 360) % 360;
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

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const lightness = (maximum + minimum) / 2;
  const delta = maximum - minimum;

  if (delta === 0) {
    return { h: 0, s: 0, l: lightness * 100 };
  }

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;

  if (maximum === red) {
    hue = 60 * (((green - blue) / delta) % 6);
  } else if (maximum === green) {
    hue = 60 * ((blue - red) / delta + 2);
  } else {
    hue = 60 * ((red - green) / delta + 4);
  }

  return { h: normalizeHue(hue), s: saturation * 100, l: lightness * 100 };
}

function hslToHex({ h, s, l }: Hsl) {
  const hue = normalizeHue(h);
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = lightness - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (hue < 60) {
    red = chroma;
    green = x;
  } else if (hue < 120) {
    red = x;
    green = chroma;
  } else if (hue < 180) {
    green = chroma;
    blue = x;
  } else if (hue < 240) {
    green = x;
    blue = chroma;
  } else if (hue < 300) {
    red = x;
    blue = chroma;
  } else {
    red = chroma;
    blue = x;
  }

  return toHex({
    r: (red + match) * 255,
    g: (green + match) * 255,
    b: (blue + match) * 255
  });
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
    blurStrength: normalizeNumber(surface.blurStrength, DEFAULT_THEME_SURFACE.blurStrength, 0, 40)
  };
}

export function normalizeDecorativeShapes(value: unknown): DecorativeShapeSettings {
  const shapes =
    value && typeof value === "object"
      ? (value as Partial<DecorativeShapeSettings>)
      : {};
  const preset = decorativeShapePresets.has(shapes.preset as DecorativeShapePreset)
    ? (shapes.preset as DecorativeShapePreset)
    : DEFAULT_DECORATIVE_SHAPES.preset;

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
    )
  };
}

export function sanitizeWallpaperUrl(value: unknown) {
  const raw = String(value ?? "").trim();

  if (!raw) {
    return "";
  }

  if (raw.startsWith("/") && !raw.startsWith("//")) {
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
    light: normalizePaletteForStorage(theme.light, DEFAULT_SITE_THEME.light)
  };
}

function effectiveBackground(rawBackground: string, mode: "dark" | "light") {
  const hsl = rgbToHsl(getRgb(rawBackground));

  if (mode === "light") {
    return hslToHex({ ...hsl, s: Math.min(hsl.s, 24), l: clamp(hsl.l, 92, 98) });
  }

  return hslToHex({ ...hsl, s: Math.min(hsl.s, 46), l: clamp(hsl.l, 5, 22) });
}

function repairAccent(rawAccent: string, background: string) {
  const candidates: string[] = [];

  for (let step = 0; step <= 20; step += 1) {
    const amount = step / 20;
    candidates.push(mix(rawAccent, lightText, amount), mix(rawAccent, darkText, amount));
  }

  return (
    candidates.find(
      (candidate) =>
        contrastRatio(candidate, background) >= 3 &&
        contrastRatio(readableTextColor(candidate), candidate) >= 4.5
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
  const background = effectiveBackground(raw.background, mode);
  const foreground = readableTextColor(background);
  const strength = paletteStrength(raw.contrast);
  const mutedSeed = mix(foreground, background, strength.mutedMix);
  const muted = ensureContrast(mutedSeed, background, 4.5, foreground);
  const accent = repairAccent(raw.accent, background);
  const accentAlt = repairAccent(raw.accentAlt, background);
  const ink = readableTextColor(accent);
  const panel = mix(background, foreground, strength.panelMix);
  const panelStrong = mix(background, foreground, strength.strongMix);
  const line = ensureContrast(mix(background, foreground, 0.18), background, 3, foreground);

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
    decorativeShapes: stored.decorativeShapes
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
    "--theme-blur-strength": `${surface.blurStrength}px`,
    "--shape-primary": decorativeShapes.primaryColor,
    "--shape-secondary": decorativeShapes.secondaryColor,
    "--shape-opacity": String(decorativeShapes.intensity / 100)
  };
}

export function contrastGrade(ratio: number) {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "Large text only";
  return "Needs adjustment";
}
