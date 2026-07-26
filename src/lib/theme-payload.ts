import { normalizeThemeForStorage } from "./theme-contrast";

export function serializeThemeDraft(theme: unknown) {
  return JSON.stringify(normalizeThemeForStorage(theme));
}
