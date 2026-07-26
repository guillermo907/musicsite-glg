"use client";

import type { CSSProperties } from "react";
import { normalizeSiteTheme, normalizeThemeForStorage, themeCssVariables } from "@/lib/theme-contrast";
import { buildPreviewThemeMapping } from "@/lib/preview-theme";
import type { SiteContent, SiteTheme } from "@/lib/types";
import styles from "./admin-dashboard.module.scss";

type LiveThemePreviewProps = {
  content: SiteContent;
  mode: "dark" | "light";
  theme: SiteTheme;
};

export function LiveThemePreview({ content, mode, theme }: LiveThemePreviewProps) {
  const stored = normalizeThemeForStorage(theme);
  const normalized = normalizeSiteTheme(stored);
  const active = mode === "dark" ? normalized : normalized.light;
  const raw = mode === "dark" ? stored : stored.light;
  const previewMapping = buildPreviewThemeMapping(stored, mode);
  const style = {
    ...themeCssVariables(stored),
    "--accent": active.accent,
    "--accent-alt": active.accentAlt,
    "--background": active.background,
    "--foreground": active.foreground,
    "--muted": active.muted,
    "--line": active.line,
    "--panel": active.panel,
    "--panel-strong": active.panelStrong,
    "--ink": active.ink,
    "--preview-wallpaper": raw.backgroundImage ? `url("${raw.backgroundImage}")` : "none"
  } as CSSProperties;
  const mapping = {
    "data-accent": previewMapping.accent,
    "data-accent-alt": previewMapping.accentAlt,
    "data-background": previewMapping.background,
    "data-contrast": previewMapping.contrast,
    "data-wallpaper": previewMapping.wallpaper ? "on" : "off",
    "data-wallpaper-visibility": String(previewMapping.wallpaperVisibility),
    "data-surface-visibility": String(previewMapping.surfaceVisibility),
    "data-strong-scrim": String(previewMapping.strongScrim),
    "data-medium-scrim": String(previewMapping.mediumScrim),
    "data-radius": String(previewMapping.borderRadius),
    "data-border-width": String(previewMapping.borderWidth),
    "data-blur": String(previewMapping.blurStrength)
  };

  return (
    <section
      className={styles.previewStudio}
      data-testid="live-theme-preview"
      data-preview-mode={mode}
      style={style}
    >
      <div className={styles.previewIntro}>
        <div>
          <span>Live composition</span>
          <h2>One draft, three real viewports.</h2>
          <p>
            Editorial hierarchy, media, testimony, contact, wallpaper, surfaces, borders,
            scrims, and blur all share the production derivation pipeline.
          </p>
        </div>
        <div className={styles.previewLegend} aria-label="Preview status">
          <span><i style={{ background: active.accent }} /> Primary</span>
          <span><i style={{ background: active.accentAlt }} /> Secondary</span>
          <span>{mode === "dark" ? "Moon" : "Sun"} · {raw.contrast}</span>
        </div>
      </div>

      <div className={styles.deviceGrid}>
        <PreviewDevice
          content={content}
          label="Desktop"
          viewport="desktop"
          mapping={mapping}
        />
        <PreviewDevice
          content={content}
          label="Tablet"
          viewport="tablet"
          mapping={mapping}
        />
        <PreviewDevice
          content={content}
          label="Mobile"
          viewport="mobile"
          mapping={mapping}
        />
      </div>
    </section>
  );
}

function PreviewDevice({
  content,
  label,
  mapping,
  viewport
}: {
  content: SiteContent;
  label: string;
  mapping: Record<string, string>;
  viewport: "desktop" | "tablet" | "mobile";
}) {
  return (
    <article
      className={styles.device}
      data-viewport={viewport}
      data-testid={`preview-${viewport}`}
      {...mapping}
    >
      <div className={styles.deviceLabel}>
        <span>{label}</span>
        <i aria-hidden="true" />
      </div>
      <div className={styles.deviceScreen}>
        <div className={styles.previewWallpaper} aria-hidden="true" />
        <div className={styles.previewScrim} aria-hidden="true" />
        <nav className={styles.sampleNav}>
          <strong>GL</strong>
          <div>
            <span>Bio</span>
            <span>Events</span>
            <span>Contact</span>
          </div>
        </nav>
        <div className={styles.sampleHero}>
          <section>
            <p>LIVE GUITAR · GUADALAJARA</p>
            <h3>{content.siteTitle}</h3>
            <span>{content.subtitle}</span>
            <button type="button">{content.primaryCta}</button>
          </section>
          <div className={styles.sampleMedia} aria-label="Gallery and media sample">
            <i />
            <strong>After the downbeat</strong>
            <span>Stage, studio, and rooms with a pulse.</span>
          </div>
        </div>
        <div className={styles.sampleLower}>
          <blockquote>
            “The room changed as soon as the first phrase landed.”
            <span>Private event · Guadalajara</span>
          </blockquote>
          <aside>
            <span>CONTACT</span>
            <strong>Build the right atmosphere.</strong>
            <i>Book a date ↗</i>
          </aside>
        </div>
      </div>
    </article>
  );
}
