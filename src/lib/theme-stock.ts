import { normalizeThemeForStorage } from "./theme-contrast";
import type { SiteTheme } from "./types";

/**
 * Approved production baseline captured on 2026-08-14.
 *
 * This is deliberately a versioned, server-owned snapshot rather than a value
 * derived from the current document or revision archive. That keeps it
 * available even when saved revisions rotate or the active theme changes.
 */
const stockThemeSnapshot: SiteTheme = normalizeThemeForStorage({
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
    intensity: 70,
    useThemePalette: true
  },
  favicon: {
    shape: "circle",
    figure: "classic-strings",
    colorScheme: "theme-field",
    fontStyle: "modern",
    showLetters: true
  },
  light: {
    accent: "#c63d06",
    accentAlt: "#0ea080",
    background: "#f7f4f3",
    backgroundImage: "/theme/stock-production-wallpaper.webp",
    contrast: "editorial"
  }
});

Object.freeze(stockThemeSnapshot.surface);
Object.freeze(stockThemeSnapshot.decorativeShapes);
Object.freeze(stockThemeSnapshot.favicon);
Object.freeze(stockThemeSnapshot.light);

/** The immutable theme that represents the approved production baseline. */
export const STOCK_SITE_THEME: SiteTheme = Object.freeze(stockThemeSnapshot);
