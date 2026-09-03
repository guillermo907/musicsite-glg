"use client";

import { useState, type CSSProperties } from "react";
import { DecorativeShapes } from "@/components/ui/decorative-shapes";
import { ArrowUpRightIcon } from "@/components/ui/vector-icons";
import { buildHomeViewModel, type HomeViewModel } from "@/lib/home-view-model";
import { normalizeSiteTheme, normalizeThemeForStorage } from "@/lib/theme-contrast";
import { buildPreviewThemeMapping, buildPreviewThemeStyle } from "@/lib/preview-theme";
import type { SiteContent, SiteLocale, SiteTheme } from "@/lib/types";
import styles from "./admin-dashboard.module.scss";

type LiveThemePreviewProps = {
  content: SiteContent;
  contentStatus: "draft" | "saved";
  mode: "dark" | "light";
  theme: SiteTheme;
};

export function LiveThemePreview({ content, contentStatus, mode, theme }: LiveThemePreviewProps) {
  const [locale, setLocale] = useState<SiteLocale>("es");
  const stored = normalizeThemeForStorage(theme);
  const normalized = normalizeSiteTheme(stored);
  const active = mode === "dark" ? normalized : normalized.light;
  const raw = mode === "dark" ? stored : stored.light;
  const viewModel = buildHomeViewModel(content, locale);
  const previewMapping = buildPreviewThemeMapping(stored, mode);
  const style = buildPreviewThemeStyle(stored, mode) as CSSProperties;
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
    "data-blur": String(previewMapping.blurStrength),
    "data-shape-preset": previewMapping.shapePreset,
    "data-shape-primary": previewMapping.shapePrimary,
    "data-shape-secondary": previewMapping.shapeSecondary,
    "data-shape-intensity": String(previewMapping.shapeIntensity),
    "data-shape-theme-palette": previewMapping.shapeUsesThemePalette ? "on" : "off"
  };

  return (
    <section
      className={styles.previewStudio}
      data-preview-content-status={contentStatus}
      data-testid="live-theme-preview"
      data-preview-mode={mode}
      style={style}
    >
      <div className={styles.previewIntro}>
        <div>
          <span>Live composition</span>
          <h2>One draft, three real viewports.</h2>
          <p>
            Editorial hierarchy, media, testimony, contact, background image, surfaces, borders,
            scrims, and blur all share the production derivation pipeline.
          </p>
        </div>
        <div className={styles.previewLegend} aria-label="Preview status">
          <span><i style={{ background: active.accent }} /> Primary</span>
          <span><i style={{ background: active.accentAlt }} /> Secondary</span>
          <span>{mode === "dark" ? "Moon" : "Sun"} · {raw.contrast}</span>
          <span className={styles.previewContentStatus} data-status={contentStatus}>
            {contentStatus === "saved"
              ? "Saved content · public parity"
              : "Content draft · not public yet"}
          </span>
          <div className={styles.previewLocaleToggle} aria-label="Preview language">
            {(["es", "en"] as const).map((option) => (
              <button
                aria-pressed={locale === option}
                key={option}
                onClick={() => setLocale(option)}
                type="button"
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.deviceGrid}>
        <PreviewDevice
          label="Desktop"
          viewport="desktop"
          mapping={mapping}
          shapePalette={active}
          shapeSettings={stored.decorativeShapes}
          viewModel={viewModel}
        />
        <PreviewDevice
          label="Tablet"
          viewport="tablet"
          mapping={mapping}
          shapePalette={active}
          shapeSettings={stored.decorativeShapes}
          viewModel={viewModel}
        />
        <PreviewDevice
          label="Mobile"
          viewport="mobile"
          mapping={mapping}
          shapePalette={active}
          shapeSettings={stored.decorativeShapes}
          viewModel={viewModel}
        />
      </div>
    </section>
  );
}

function PreviewDevice({
  label,
  mapping,
  shapePalette,
  shapeSettings,
  viewModel,
  viewport
}: {
  label: string;
  mapping: Record<string, string>;
  shapePalette: { accent: string; accentAlt: string; foreground: string };
  shapeSettings: SiteTheme["decorativeShapes"];
  viewModel: HomeViewModel;
  viewport: "desktop" | "tablet" | "mobile";
}) {
  const { labels, localized, previewVideo } = viewModel;
  const testimonial = localized.testimonials[0];
  const eventPackage = localized.eventPackages.find((item) => item.featured) ?? localized.eventPackages[0];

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
            <span>{labels.bio}</span>
            <span>{labels.events}</span>
            <span>{labels.contact}</span>
          </div>
        </nav>
        <div className={styles.sampleHero}>
          <section>
            <p>{labels.kicker}</p>
            <h3>{localized.siteTitle}</h3>
            <span>{localized.subtitle}</span>
            <button tabIndex={-1} type="button">{localized.primaryCta}</button>
          </section>
          <div className={styles.sampleIdentity} aria-label={labels.identityTop}>
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <p>{labels.identityTop}</p>
            <strong>{labels.identityMain}</strong>
            <small>{labels.identitySmall}</small>
          </div>
        </div>
        <div className={styles.sampleLower}>
          <DecorativeShapes
            className={styles.sampleTestimonialRibbon}
            palette={shapePalette}
            placement="preview"
            settings={shapeSettings}
          />
          {previewVideo ? (
            <figure
              className={styles.sampleVideo}
              style={{
                "--sample-video-poster": previewVideo.poster
                  ? `url("${previewVideo.poster.replaceAll('"', '\\"')}")`
                  : "none"
              } as CSSProperties}
            >
              <strong>{previewVideo.title}</strong>
              <span>{previewVideo.eyebrow}</span>
            </figure>
          ) : null}
          {testimonial ? (
            <blockquote>
              “{testimonial.quote}”
              <span>{testimonial.name} · {testimonial.role}</span>
            </blockquote>
          ) : null}
          <aside>
            <span>{labels.contactLabel}</span>
            <strong>{localized.contactTitle}</strong>
            {eventPackage ? (
              <em>{eventPackage.title} · {eventPackage.price}</em>
            ) : null}
            <i>
              {localized.primaryCta}
              <ArrowUpRightIcon />
            </i>
          </aside>
        </div>
      </div>
    </article>
  );
}
