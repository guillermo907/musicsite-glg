import { normalizeSiteTheme, normalizeThemeForStorage } from "./theme-contrast";

export function buildPreviewThemeMapping(theme: unknown, mode: "dark" | "light") {
  const stored = normalizeThemeForStorage(theme);
  const normalized = normalizeSiteTheme(stored);
  const active = mode === "dark" ? normalized : normalized.light;
  const raw = mode === "dark" ? stored : stored.light;
  const surface = stored.surface;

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
    blurStrength: surface.blurStrength
  };
}
