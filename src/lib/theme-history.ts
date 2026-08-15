import { normalizeThemeForStorage } from "./theme-contrast";
import { STOCK_SITE_THEME } from "./theme-stock";
import type { SiteTheme, ThemeRevision } from "./types";

function themeFingerprint(theme: unknown) {
  return JSON.stringify(normalizeThemeForStorage(theme));
}

function hashFingerprint(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

export function themesMatch(first: unknown, second: unknown) {
  return themeFingerprint(first) === themeFingerprint(second);
}

export function normalizeThemeHistory(value: unknown): ThemeRevision[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();
  const revisions: ThemeRevision[] = [];

  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") {
      continue;
    }

    const revision = candidate as Partial<ThemeRevision>;
    const date = new Date(String(revision.savedAt ?? ""));
    const id = String(revision.id ?? "").trim();

    if (!id || Number.isNaN(date.getTime()) || !revision.theme) {
      continue;
    }

    const theme = normalizeThemeForStorage(revision.theme);
    const fingerprint = themeFingerprint(theme);

    if (seen.has(fingerprint)) {
      continue;
    }

    seen.add(fingerprint);
    revisions.push({
      id,
      savedAt: date.toISOString(),
      theme
    });

    if (revisions.length === 3) {
      break;
    }
  }

  return revisions;
}

export function createThemeRevision(theme: unknown, savedAt = new Date().toISOString()): ThemeRevision {
  const normalizedTheme = normalizeThemeForStorage(theme);
  const normalizedDate = new Date(savedAt).toISOString();
  const fingerprint = themeFingerprint(normalizedTheme);

  return {
    id: `theme-${normalizedDate.replace(/\D/g, "").slice(0, 17)}-${hashFingerprint(fingerprint)}`,
    savedAt: normalizedDate,
    theme: normalizedTheme
  };
}

export function buildThemeHistory(
  value: unknown,
  currentTheme: unknown,
  nextTheme: unknown,
  savedAt = new Date().toISOString()
) {
  const history = normalizeThemeHistory(value);
  const current = normalizeThemeForStorage(currentTheme);
  const next = normalizeThemeForStorage(nextTheme);

  if (themesMatch(current, next)) {
    return history;
  }

  const snapshot = createThemeRevision(current, savedAt);
  return [
    snapshot,
    ...history.filter((revision) => !themesMatch(revision.theme, current))
  ].slice(0, 3);
}

export function restoreThemeFromHistory(
  currentTheme: unknown,
  value: unknown,
  revisionId: string,
  savedAt = new Date().toISOString()
): { theme: SiteTheme; themeHistory: ThemeRevision[] } | null {
  const history = normalizeThemeHistory(value);
  const revision = history.find((entry) => entry.id === revisionId);

  if (!revision) {
    return null;
  }

  const remaining = history.filter((entry) => entry.id !== revision.id);
  return {
    theme: normalizeThemeForStorage(revision.theme),
    themeHistory: buildThemeHistory(remaining, currentTheme, revision.theme, savedAt)
  };
}

export function restoreStockTheme(
  currentTheme: unknown,
  value: unknown,
  savedAt = new Date().toISOString()
): { theme: SiteTheme; themeHistory: ThemeRevision[]; unchanged: boolean } {
  const theme = normalizeThemeForStorage(STOCK_SITE_THEME);
  const unchanged = themesMatch(currentTheme, theme);

  return {
    theme,
    themeHistory: buildThemeHistory(value, currentTheme, theme, savedAt),
    unchanged
  };
}
