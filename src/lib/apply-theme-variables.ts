import { themeCssVariables } from "./theme-contrast";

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
}
