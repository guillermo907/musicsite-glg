"use client";

import { useEffect } from "react";
import { themeVariablesAppliedEvent } from "@/lib/apply-theme-variables";
import {
  buildThemeFavicon,
  DEFAULT_THEME_FAVICON_PALETTE,
  normalizeThemeFaviconPalette,
  normalizeThemeFaviconSettings,
  type ThemeFaviconEffectiveTheme,
} from "@/lib/theme-favicon";
import type { ThemeFaviconSettings } from "@/lib/types";

const faviconSelector = 'link[data-theme-favicon="true"]';
const themeChangeEvent = "guillermo-lopez-theme-change";
const pendingFavicon =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3C/svg%3E";

function readPalette(source: Element): ThemeFaviconEffectiveTheme {
  const computed = window.getComputedStyle(source);
  return normalizeThemeFaviconPalette({
    background: computed.getPropertyValue("--background"),
    foreground: computed.getPropertyValue("--foreground"),
    accent: computed.getPropertyValue("--accent"),
    accentAlt: computed.getPropertyValue("--accent-alt"),
  });
}

function readSettings(source: Element): ThemeFaviconSettings {
  const computed = window.getComputedStyle(source);
  return normalizeThemeFaviconSettings({
    shape: computed.getPropertyValue("--favicon-shape").trim(),
    figure: computed.getPropertyValue("--favicon-figure").trim(),
    colorScheme: computed
      .getPropertyValue("--favicon-color-scheme")
      .trim(),
    fontStyle: computed.getPropertyValue("--favicon-font-style").trim(),
    showLetters:
      computed.getPropertyValue("--favicon-show-letters").trim() !== "0",
  } as Partial<ThemeFaviconSettings>);
}

function getThemeSource(): Element {
  return (
    document.querySelector("[data-theme-scope]") ?? document.documentElement
  );
}

function getDynamicFavicon(): HTMLLinkElement {
  const existing = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(faviconSelector),
  );
  const favicon = existing.shift() ?? document.createElement("link");

  for (const duplicate of existing) duplicate.remove();

  favicon.rel = "icon";
  favicon.type = "image/svg+xml";
  favicon.sizes = "any";
  favicon.media = "all";
  favicon.dataset.themeFavicon = "true";
  if (!favicon.isConnected) document.head.append(favicon);

  return favicon;
}

function commitThemeFavicon(href: string): void {
  const current = getDynamicFavicon();
  if (current.getAttribute("href") === href) return;

  // Replacing the node is intentional. Chrome and Safari can keep displaying
  // the previous tab icon when only the href of an existing data-URL link is
  // mutated, especially after a back/forward-cache restore.
  const replacement = document.createElement("link");
  replacement.rel = "icon";
  replacement.type = "image/svg+xml";
  replacement.sizes = "any";
  replacement.media = "all";
  replacement.dataset.themeFavicon = "true";
  replacement.href = href;
  current.replaceWith(replacement);
}

function updateThemeFavicon(): void {
  if (document.documentElement.dataset.runtimeThemeReady !== "true") return;

  const source = getThemeSource();
  const result = buildThemeFavicon({
    settings:
      typeof window === "undefined" ? undefined : readSettings(source),
    effectiveTheme:
      typeof window === "undefined"
        ? DEFAULT_THEME_FAVICON_PALETTE
        : readPalette(source),
  });
  commitThemeFavicon(result.dataUrl);
}

/** Apply the saved favicon synchronously before the gated public page is revealed. */
export function refreshThemeFavicon(): void {
  updateThemeFavicon();
}

export function DynamicThemeFavicon() {
  useEffect(() => {
    const favicon = getDynamicFavicon();
    if (!favicon.getAttribute("href")) favicon.setAttribute("href", pendingFavicon);

    document.head
      .querySelectorAll<HTMLLinkElement>('link[rel~="icon"]:not([data-theme-favicon="true"])')
      .forEach((fallback) => {
        fallback.media = "not all";
        fallback.dataset.themeFaviconFallback = "disabled";
      });

    let frameId = 0;
    const scheduleUpdate = () => {
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(updateThemeFavicon);
    };
    const observer = new MutationObserver(scheduleUpdate);
    const themeStylesheet = document.querySelector<HTMLLinkElement>(
      'link[href^="/api/public/theme.css"]',
    );

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    window.addEventListener(themeChangeEvent, scheduleUpdate);
    window.addEventListener(themeVariablesAppliedEvent, scheduleUpdate);
    window.addEventListener("storage", scheduleUpdate);
    window.addEventListener("pageshow", scheduleUpdate);
    themeStylesheet?.addEventListener("load", scheduleUpdate);
    scheduleUpdate();

    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener(themeChangeEvent, scheduleUpdate);
      window.removeEventListener(themeVariablesAppliedEvent, scheduleUpdate);
      window.removeEventListener("storage", scheduleUpdate);
      window.removeEventListener("pageshow", scheduleUpdate);
      themeStylesheet?.removeEventListener("load", scheduleUpdate);
    };
  }, []);

  return null;
}
