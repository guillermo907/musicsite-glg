"use client";

import Image from "next/image";
import {
  buildThemeFavicon,
  type ThemeFaviconEffectiveTheme
} from "@/lib/theme-favicon";
import type {
  ThemeFaviconColorScheme,
  ThemeFaviconFigure,
  ThemeFaviconFontStyle,
  ThemeFaviconSettings,
  ThemeFaviconShape
} from "@/lib/types";
import styles from "./admin-dashboard.module.scss";

type FaviconStudioProps = {
  browserTitle: string;
  effectiveTheme: ThemeFaviconEffectiveTheme;
  mode: "dark" | "light";
  onChange: (settings: ThemeFaviconSettings) => void;
  settings: ThemeFaviconSettings;
};

const shapeOptions: Array<{
  value: ThemeFaviconShape;
  label: string;
  description: string;
}> = [
  { value: "circle", label: "Circle", description: "Perfectly round" },
  { value: "rounded-square", label: "Rounded square", description: "Soft corners" },
  { value: "square", label: "Square", description: "Crisp frame" },
  { value: "guitar-pick", label: "Guitar pick", description: "Pick silhouette" }
];

const figureOptions: Array<{
  value: ThemeFaviconFigure;
  label: string;
  description: string;
}> = [
  { value: "classic-strings", label: "Classic strings", description: "Six vertical strings" },
  { value: "soundhole", label: "Soundhole", description: "Rosette detail" },
  { value: "fretboard", label: "Fretboard", description: "Strings and frets" },
  { value: "bridge-strings", label: "Bridge strings", description: "Minimal bridge" }
];

const colorSchemeOptions: Array<{
  value: ThemeFaviconColorScheme;
  label: string;
  description: string;
}> = [
  { value: "theme-field", label: "Theme field", description: "Background-led" },
  { value: "accent-hero", label: "Accent hero", description: "Primary accent" },
  { value: "alternate-hero", label: "Alternate hero", description: "Alternate accent" },
  { value: "dual-halo", label: "Dual halo", description: "Both accents" }
];

const fontStyleOptions: Array<{
  value: ThemeFaviconFontStyle;
  label: string;
  description: string;
}> = [
  { value: "editorial", label: "Homepage banner", description: "Exact bold serif GL" },
  { value: "modern", label: "Modern", description: "Rounded monoline" },
  { value: "stock", label: "Original", description: "The stock GL design" },
  { value: "compact", label: "Stencil", description: "Bold angular display" }
];

function FaviconImage({
  alt,
  className,
  effectiveTheme,
  settings,
  size
}: {
  alt: string;
  className?: string;
  effectiveTheme: ThemeFaviconEffectiveTheme;
  settings: ThemeFaviconSettings;
  size: number;
}) {
  const { dataUrl } = buildThemeFavicon({ effectiveTheme, settings });

  return (
    <Image
      alt={alt}
      className={className}
      height={size}
      src={dataUrl}
      unoptimized
      width={size}
    />
  );
}

function ChoiceGrid<T extends string>({
  effectiveTheme,
  getPreviewSettings,
  label,
  onSelect,
  options,
  selected,
  testIdPrefix
}: {
  effectiveTheme: ThemeFaviconEffectiveTheme;
  getPreviewSettings: (value: T) => ThemeFaviconSettings;
  label: string;
  onSelect: (value: T) => void;
  options: Array<{ value: T; label: string; description: string }>;
  selected: T;
  testIdPrefix: string;
}) {
  return (
    <fieldset className={styles.faviconChoiceGroup}>
      <legend>{label}</legend>
      <div className={styles.faviconChoiceGrid}>
        {options.map((option) => {
          const previewSettings = getPreviewSettings(option.value);
          const isSelected = option.value === selected;

          return (
            <button
              key={option.value}
              type="button"
              aria-label={`${label}: ${option.label}`}
              aria-pressed={isSelected}
              data-testid={`${testIdPrefix}-${option.value}`}
              onClick={() => onSelect(option.value)}
            >
              <span className={styles.faviconChoiceImage} aria-hidden="true">
                <FaviconImage
                  alt=""
                  effectiveTheme={effectiveTheme}
                  settings={previewSettings}
                  size={60}
                />
              </span>
              <span>{option.label}</span>
              <small>{isSelected ? `Selected · ${option.description}` : option.description}</small>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function FaviconStudio({
  browserTitle,
  effectiveTheme,
  mode,
  onChange,
  settings
}: FaviconStudioProps) {
  return (
    <div className={styles.faviconStudio} data-testid="favicon-studio">
      <div className={styles.faviconWorkbench}>
        <div className={styles.faviconHeroPreview}>
          <header>
            <span>Live preview</span>
            <strong>{mode === "dark" ? "Dark" : "Light"} theme colors</strong>
          </header>
          <div className={styles.faviconLargePreview} data-testid="favicon-large-preview">
            <FaviconImage
              alt="Current favicon preview"
              effectiveTheme={effectiveTheme}
              settings={settings}
              size={128}
            />
          </div>
          <p>One design for the whole site. Its colors follow the active theme.</p>
        </div>

        <div className={styles.faviconTabPreviews} aria-label="Browser tab size previews">
          {[32, 16].map((size) => (
            <div key={size} data-testid={`favicon-tab-preview-${size}`}>
              <span className={styles.faviconTabControls} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className={styles.faviconTabTitle}>
                <FaviconImage
                  alt=""
                  effectiveTheme={effectiveTheme}
                  settings={settings}
                  size={size}
                />
                <strong>{browserTitle}</strong>
              </span>
              <small>{size} px</small>
            </div>
          ))}
        </div>
      </div>

      <ChoiceGrid
        effectiveTheme={effectiveTheme}
        getPreviewSettings={(shape) => ({ ...settings, shape })}
        label="Outer shape"
        onSelect={(shape) => onChange({ ...settings, shape })}
        options={shapeOptions}
        selected={settings.shape}
        testIdPrefix="favicon-shape"
      />
      <ChoiceGrid
        effectiveTheme={effectiveTheme}
        getPreviewSettings={(figure) => ({ ...settings, figure })}
        label="Guitar figure"
        onSelect={(figure) => onChange({ ...settings, figure })}
        options={figureOptions}
        selected={settings.figure}
        testIdPrefix="favicon-figure"
      />
      <label className={styles.faviconLettersControl}>
        <input
          type="checkbox"
          checked={settings.showLetters}
          data-testid="favicon-show-letters"
          onChange={(event) =>
            onChange({ ...settings, showLetters: event.target.checked })
          }
        />
        <span>
          <strong>Show GL letters</strong>
          <small>
            When hidden, the six-string guitar figure becomes brighter for a clear icon at tab size.
          </small>
        </span>
      </label>
      <ChoiceGrid
        effectiveTheme={effectiveTheme}
        getPreviewSettings={(fontStyle) => ({
          ...settings,
          fontStyle,
          showLetters: true
        })}
        label="Font type"
        onSelect={(fontStyle) => onChange({ ...settings, fontStyle })}
        options={fontStyleOptions}
        selected={settings.fontStyle}
        testIdPrefix="favicon-font-style"
      />
      <ChoiceGrid
        effectiveTheme={effectiveTheme}
        getPreviewSettings={(colorScheme) => ({ ...settings, colorScheme })}
        label="Theme color treatment"
        onSelect={(colorScheme) => onChange({ ...settings, colorScheme })}
        options={colorSchemeOptions}
        selected={settings.colorScheme}
        testIdPrefix="favicon-color-scheme"
      />
    </div>
  );
}
