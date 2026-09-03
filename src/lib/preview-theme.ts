import {
  normalizeSiteTheme,
  normalizeThemeForStorage,
  themeCssVariables
} from "./theme-contrast";

export function buildPreviewThemeMapping(theme: unknown, mode: "dark" | "light") {
  const stored = normalizeThemeForStorage(theme);
  const normalized = normalizeSiteTheme(stored);
  const active = mode === "dark" ? normalized : normalized.light;
  const raw = mode === "dark" ? stored : stored.light;
  const surface = stored.surface;
  const decorativeShapes = stored.decorativeShapes;

  return {
    accent: active.accent,
    accentAlt: active.accentAlt,
    background: active.background,
    contrast: raw.contrast,
    wallpaper: raw.backgroundImage,
    wallpaperVisibility: surface.wallpaperVisibility,
    surfaceVisibility: surface.surfaceVisibility,
    strongScrim: surface.strongScrim,
    mediumScrim: surface.mediumScrim,
    borderRadius: surface.borderRadius,
    borderWidth: surface.borderWidth,
    blurStrength: surface.blurStrength,
    shapePreset: decorativeShapes.preset,
    shapePrimary: decorativeShapes.primaryColor,
    shapeSecondary: decorativeShapes.secondaryColor,
    shapeIntensity: decorativeShapes.intensity,
    shapeUsesThemePalette: decorativeShapes.useThemePalette !== false
  };
}

export function buildPreviewThemeStyle(
  theme: unknown,
  mode: "dark" | "light"
): Record<string, string> {
  const stored = normalizeThemeForStorage(theme);
  const normalized = normalizeSiteTheme(stored);
  const active = mode === "dark" ? normalized : normalized.light;
  const variables = themeCssVariables(stored);
  const previewVariables = Object.fromEntries(
    Object.entries(variables).filter(
      ([property]) => property !== "--theme-admin-border-width"
    )
  );

  return {
    ...previewVariables,
    "--accent": active.accent,
    "--accent-alt": active.accentAlt,
    "--background": active.background,
    "--foreground": active.foreground,
    "--muted": active.muted,
    "--line": active.line,
    "--panel": active.panel,
    "--panel-strong": active.panelStrong,
    "--ink": active.ink,
    "--preview-wallpaper":
      variables[mode === "dark" ? "--theme-wallpaper-dark" : "--theme-wallpaper-light"]
  };
}
