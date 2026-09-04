import { themeCssVariables } from "./theme-contrast";

export const themeVariablesAppliedEvent =
  "guillermo-lopez-theme-variables-applied";

export function applyThemeVariables(theme: unknown, target: HTMLElement = document.documentElement) {
  [
    "--accent",
    "--accent-alt",
    "--background",
    "--foreground",
    "--muted",
    "--line",
    "--panel",
    "--panel-strong",
    "--ink"
  ].forEach((property) => target.style.removeProperty(property));

  Object.entries(themeCssVariables(theme)).forEach(([property, value]) => {
    target.style.setProperty(property, value);
  });

  if (typeof window !== "undefined" && target === document.documentElement) {
    window.dispatchEvent(new Event(themeVariablesAppliedEvent));
  }
}

/** Apply the authoritative saved theme before runtime content is revealed. */
export function applyRuntimeThemeVariables(
  theme: unknown,
  target: HTMLElement = document.documentElement
) {
  if (target === document.documentElement) {
    target.dataset.runtimeThemeReady = "true";
  }
  applyThemeVariables(theme, target);
}
