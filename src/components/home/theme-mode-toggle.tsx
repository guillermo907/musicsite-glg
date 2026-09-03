"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/ui/vector-icons";
import styles from "./theme-mode-toggle.module.scss";

export type ThemeMode = "dark" | "light";

const storageKey = "guillermo-lopez-theme";
const legacyStorageKey = "auto-gdl-theme";
const changeEvent = "guillermo-lopez-theme-change";
let volatileTheme: ThemeMode = "dark";

function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "dark";
  }

  try {
    const value =
      window.localStorage.getItem(storageKey) ??
      window.localStorage.getItem(legacyStorageKey);

    if (value === "light" || value === "dark") {
      volatileTheme = value;
    }

    return volatileTheme;
  } catch {
    return volatileTheme;
  }
}

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(changeEvent, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(changeEvent, callback);
  };
}

function applyTheme(mode: ThemeMode) {
  if (typeof document === "undefined") {
    return;
  }

  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme = mode;
}

function storeTheme(mode: ThemeMode) {
  volatileTheme = mode;
  applyTheme(mode);

  try {
    window.localStorage.setItem(storageKey, mode);
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }

  window.dispatchEvent(new Event(changeEvent));
}

export function useThemeMode() {
  return useSyncExternalStore<ThemeMode>(subscribeTheme, readStoredTheme, () => "dark");
}

export function ThemeModeToggle() {
  const mode = useThemeMode();

  useEffect(() => {
    applyTheme(mode);
    try {
      if (!window.localStorage.getItem(storageKey)) {
        window.localStorage.setItem(storageKey, mode);
      }
    } catch {
      // Storage can be unavailable in private or restricted contexts.
    }
  }, [mode]);

  return (
    <button
      className={styles.toggle}
      type="button"
      onClick={() => storeTheme(mode === "dark" ? "light" : "dark")}
      aria-label={`Switch to ${mode === "dark" ? "light" : "dark"} theme`}
      aria-pressed={mode === "light"}
      data-testid="public-theme-toggle"
    >
      <span className={styles.track} aria-hidden="true">
        <SunIcon className={styles.sun} />
        <MoonIcon className={styles.moon} />
        <span className={styles.knob} />
      </span>
    </button>
  );
}
