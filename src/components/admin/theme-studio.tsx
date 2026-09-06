"use client";

import {
  useRef,
  useState,
  useTransition
} from "react";
import {
  restoreAdminStockTheme,
  restoreAdminTheme,
  saveAdminTheme,
  type HostgatorSaveResult as SaveState
} from "@/lib/hostgator-api";
import { applyThemeVariables } from "@/lib/apply-theme-variables";
import { STOCK_SITE_THEME } from "@/lib/theme-stock";
import {
  DEFAULT_SITE_THEME,
  contrastRatio,
  getThemeContrastPolicy,
  normalizeSiteTheme,
  normalizeThemeForStorage,
  sanitizeWallpaperUrl
} from "@/lib/theme-contrast";
import { serializeThemeDraft } from "@/lib/theme-payload";
import {
  DecorativeShapes,
  decorativeShapeOptions
} from "@/components/ui/decorative-shapes";
import { MoonIcon, OrbitIcon, SunIcon } from "@/components/ui/vector-icons";
import type {
  DecorativeShapeSettings,
  SiteContent,
  SiteTheme,
  ThemeContrastMode,
  ThemeRevision,
  ThemeSettings,
  ThemeSurfaceSettings
} from "@/lib/types";
import { FaviconStudio } from "./favicon-studio";
import { LiveThemePreview } from "./live-theme-preview";
import styles from "./admin-dashboard.module.scss";

type ThemeStudioProps = {
  content: SiteContent;
  contentStatus: "draft" | "saved";
  initialTheme: SiteTheme;
  initialHistory: ThemeRevision[];
};

type UploadPhase = "idle" | "processing" | "ready" | "error";

type PaletteSuggestion = {
  label: string;
  dark: Pick<ThemeSettings, "accent" | "accentAlt" | "background">;
  light: Pick<ThemeSettings, "accent" | "accentAlt" | "background">;
};

const emptyState: SaveState = { ok: false, message: "" };

const surfaceControls: Array<{
  token: keyof ThemeSurfaceSettings;
  label: string;
  helper: string;
  min: number;
  max: number;
  unit: string;
  variant?: "admin";
  step?: number;
}> = [
  {
    token: "wallpaperVisibility",
    label: "Background image visibility",
    helper: "Presence of the shared image behind the page atmosphere.",
    min: 0,
    max: 100,
    unit: "%"
  },
  {
    token: "surfaceVisibility",
    label: "Surface visibility",
    helper: "Opacity of cards, navigation, and editorial panels.",
    min: 0,
    max: 100,
    unit: "%"
  },
  {
    token: "strongScrim",
    label: "Strong scrim",
    helper: "Text protection for hero and contact moments.",
    min: 40,
    max: 100,
    unit: "%"
  },
  {
    token: "mediumScrim",
    label: "Medium scrim",
    helper: "Atmospheric protection for supporting surfaces.",
    min: 20,
    max: 100,
    unit: "%"
  },
  {
    token: "borderRadius",
    label: "Global border radius",
    helper: "Shape language for cards, media, and callouts.",
    min: 0,
    max: 40,
    unit: "px"
  },
  {
    token: "borderWidth",
    label: "Website border width",
    helper: "Shared edge weight across public website surfaces.",
    min: 0,
    max: 6,
    unit: "px"
  },
  {
    token: "blurStrength",
    label: "Backdrop blur",
    helper: "Depth and separation over wallpaper imagery.",
    min: 0,
    max: 40,
    unit: "px"
  },
  {
    token: "adminBorderWidth",
    label: "Admin panel border width",
    helper:
      "Independent edge weight for the private admin workspace when Use site theme is enabled. Does not change the public website.",
    min: 0,
    max: 6,
    unit: "px",
    variant: "admin",
    step: 0.1
  }
];

export function ThemeStudio({
  content,
  contentStatus,
  initialHistory,
  initialTheme
}: ThemeStudioProps) {
  const normalizedInitial = normalizeThemeForStorage(initialTheme);
  const [draft, setDraft] = useState<SiteTheme>(normalizedInitial);
  const [savedTheme, setSavedTheme] = useState<SiteTheme>(normalizedInitial);
  const [history, setHistory] = useState(initialHistory);
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [suggestions, setSuggestions] = useState<PaletteSuggestion[]>([]);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadMessage, setUploadMessage] = useState(
    "Upload the shared page background to extract coordinated dark and light palettes."
  );
  const [saveState, setSaveState] = useState<SaveState>(emptyState);
  const [restoreState, setRestoreState] = useState<SaveState>(emptyState);
  const [saving, startSaving] = useTransition();
  const [restoring, startRestoring] = useTransition();
  const draftRef = useRef(draft);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const effective = normalizeSiteTheme(draft);
  const activeRaw = mode === "dark" ? draft : draft.light;
  const activeEffective = mode === "dark" ? effective : effective.light;
  const activeContrastPolicy = getThemeContrastPolicy(activeRaw.contrast);
  const activeShapeOption =
    decorativeShapeOptions.find((option) => option.preset === draft.decorativeShapes.preset) ??
    decorativeShapeOptions[0];
  const wallpaperIsValid = [draft.backgroundImage, draft.light.backgroundImage].every(
    (image) => !image || Boolean(sanitizeWallpaperUrl(image))
  );
  const dirty =
    JSON.stringify(normalizeThemeForStorage(draft)) !==
    JSON.stringify(normalizeThemeForStorage(savedTheme));

  function commitDraft(updater: SiteTheme | ((current: SiteTheme) => SiteTheme)) {
    setDraft((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      draftRef.current = next;
      return next;
    });
  }

  function updatePalette<K extends keyof ThemeSettings>(key: K, value: ThemeSettings[K]) {
    commitDraft((current) =>
      mode === "dark"
        ? { ...current, [key]: value }
        : { ...current, light: { ...current.light, [key]: value } }
    );
  }

  function updateSurface(key: keyof ThemeSurfaceSettings, value: number) {
    commitDraft((current) => ({
      ...current,
      surface: { ...current.surface, [key]: value }
    }));
  }

  function updateDecorativeShape<K extends keyof DecorativeShapeSettings>(
    key: K,
    value: DecorativeShapeSettings[K]
  ) {
    commitDraft((current) => ({
      ...current,
      decorativeShapes: { ...current.decorativeShapes, [key]: value }
    }));
  }

  function updateFavicon(favicon: SiteTheme["favicon"]) {
    commitDraft((current) => ({ ...current, favicon }));
  }

  function acceptPersistedState(result: SaveState) {
    if (!result.ok || !result.theme) return;

    const next = normalizeThemeForStorage(result.theme);
    draftRef.current = next;
    setDraft(next);
    setSavedTheme(next);
    setHistory(result.themeHistory ?? []);
    applyThemeVariables(next);
  }

  function saveTheme() {
    startSaving(async () => {
      try {
        const result = await saveAdminTheme(
          JSON.parse(serializeThemeDraft(draftRef.current)) as SiteTheme
        );
        setSaveState(result);
        acceptPersistedState(result);
      } catch (error) {
        setSaveState({
          ok: false,
          message: error instanceof Error ? error.message : "Could not save the theme."
        });
      }
    });
  }

  function restoreTheme(revisionId: string) {
    startRestoring(async () => {
      try {
        const result = await restoreAdminTheme(revisionId);
        setRestoreState(result);
        acceptPersistedState(result);
      } catch (error) {
        setRestoreState({
          ok: false,
          message: error instanceof Error
            ? error.message
            : "Could not restore the theme revision."
        });
      }
    });
  }

  function restoreStockTheme() {
    startRestoring(async () => {
      try {
        const result = await restoreAdminStockTheme();
        setRestoreState(result);
        acceptPersistedState(result);
      } catch (error) {
        setRestoreState({
          ok: false,
          message: error instanceof Error
            ? error.message
            : "Could not restore the stock theme."
        });
      }
    });
  }

  async function handleWallpaperFile(file: File | undefined) {
    if (!file) return;

    setUploadPhase("processing");
    setUploadMessage("Reading and constraining the image…");

    try {
      const processed = await processWallpaper(file, (message) => setUploadMessage(message));
      setSuggestions(processed.suggestions);
      commitDraft((current) => {
        const suggestion = processed.suggestions[0];
        return {
          ...current,
          backgroundImage: processed.dataUrl,
          ...(suggestion?.dark ?? {}),
          decorativeShapes: suggestion
            ? {
                ...current.decorativeShapes,
                primaryColor: suggestion.dark.accent,
                secondaryColor: suggestion.dark.accentAlt
              }
            : current.decorativeShapes,
          light: {
            ...current.light,
            backgroundImage: processed.dataUrl,
            ...(suggestion?.light ?? {})
          }
        };
      });
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      setUploadPhase("ready");
      setUploadMessage(
        `${file.name} is compressed, applied as the shared background, and ready to save.`
      );
    } catch (error) {
      setUploadPhase("error");
      setUploadMessage(
        error instanceof Error
          ? error.message
          : "The background image could not be processed. Try a smaller JPG, PNG, or WebP."
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function applySuggestion(suggestion: PaletteSuggestion) {
    const palette = mode === "dark" ? suggestion.dark : suggestion.light;
    commitDraft((current) =>
      mode === "dark"
        ? {
            ...current,
            ...palette,
            decorativeShapes: {
              ...current.decorativeShapes,
              primaryColor: palette.accent,
              secondaryColor: palette.accentAlt
            }
          }
        : {
            ...current,
            decorativeShapes: {
              ...current.decorativeShapes,
              primaryColor: palette.accent,
              secondaryColor: palette.accentAlt
            },
            light: { ...current.light, ...palette }
          }
    );
  }

  return (
    <div className={styles.themeWorkspace} data-testid="theme-studio">
      <section className={styles.themeCommand}>
        <div className={styles.themeCommandCopy}>
          <span>Appearance studio</span>
          <h2>Shape the atmosphere, keep the music legible.</h2>
          <p>
            Draft changes stay here until Save. Raw choices remain visible; the shared
            production pipeline quietly repairs contrast when rendering needs it.
          </p>
        </div>
        <div className={styles.themeCommandActions}>
          <div className={styles.modeSwitch} aria-label="Preview palette">
            <button
              type="button"
              data-testid="theme-mode-dark"
              aria-pressed={mode === "dark"}
              onClick={() => setMode("dark")}
            >
              <MoonIcon /> Dark
            </button>
            <button
              type="button"
              data-testid="theme-mode-light"
              aria-pressed={mode === "light"}
              onClick={() => setMode("light")}
            >
              <SunIcon /> Light
            </button>
          </div>
          <button
            className={styles.resetButton}
            type="button"
            data-testid="theme-reset"
            onClick={() => {
              const defaults = normalizeThemeForStorage(DEFAULT_SITE_THEME);
              draftRef.current = defaults;
              setDraft(defaults);
              setSuggestions([]);
              setUploadPhase("idle");
              setUploadMessage("Guillermo defaults are in the draft. Save to publish them.");
            }}
          >
            Reset draft
          </button>
        </div>
      </section>

      <div className={styles.themeColumns}>
        <div className={styles.controlColumn}>
          <ControlSection
            eyebrow="01"
            title="Background image"
            description="One shared image powers the page atmosphere and palette extraction in both modes."
          >
            <div className={styles.uploadCard} data-phase={uploadPhase}>
              <div>
                <span>Shared page background</span>
                <strong>
                  {uploadPhase === "processing"
                    ? "Processing"
                    : uploadPhase === "ready"
                      ? "Ready"
                      : uploadPhase === "error"
                        ? "Needs attention"
                        : "Idle"}
                </strong>
                <p role="status" aria-live="polite">{uploadMessage}</p>
              </div>
              <div className={styles.uploadActions}>
                <label>
                  <span>{draft.backgroundImage || draft.light.backgroundImage ? "Replace image" : "Choose image"}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    data-testid="wallpaper-upload"
                    disabled={uploadPhase === "processing"}
                    onClick={(event) => {
                      event.currentTarget.value = "";
                    }}
                    onChange={(event) => void handleWallpaperFile(event.target.files?.[0])}
                  />
                </label>
                <button
                  type="button"
                  data-testid="wallpaper-remove"
                  disabled={
                    (!draft.backgroundImage && !draft.light.backgroundImage) ||
                    uploadPhase === "processing"
                  }
                  onClick={() => {
                    commitDraft((current) => ({
                      ...current,
                      backgroundImage: "",
                      light: { ...current.light, backgroundImage: "" }
                    }));
                    setSuggestions([]);
                    setUploadPhase("idle");
                    setUploadMessage("The shared background image is removed from the draft.");
                  }}
                >
                  Remove
                </button>
              </div>
            </div>

            {suggestions.length > 0 ? (
              <div className={styles.paletteSuggestions} data-testid="palette-suggestions">
                <div>
                  <strong>Suggested palettes</strong>
                  <span>Extracted from this background image</span>
                </div>
                <div>
                  {suggestions.map((suggestion) => {
                    const palette = mode === "dark" ? suggestion.dark : suggestion.light;
                    return (
                      <button
                        key={suggestion.label}
                        type="button"
                        onClick={() => applySuggestion(suggestion)}
                      >
                        <span>
                          <i style={{ background: palette.background }} />
                          <i style={{ background: palette.accent }} />
                          <i style={{ background: palette.accentAlt }} />
                        </span>
                        <strong>{suggestion.label}</strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </ControlSection>

          <ControlSection
            eyebrow="02"
            title="Palette"
            description={`Editing the ${mode} palette. Effective chips show accessible rendering values.`}
          >
            <div className={styles.colorGrid}>
              <ColorControl
                id={`${mode}-accent`}
                label="Accent"
                value={activeRaw.accent}
                effective={activeEffective.accent}
                background={activeEffective.background}
                target={activeContrastPolicy.accent}
                targetLabel="UI"
                onChange={(value) => updatePalette("accent", value)}
              />
              <ColorControl
                id={`${mode}-accent-alt`}
                label="Secondary accent"
                value={activeRaw.accentAlt}
                effective={activeEffective.accentAlt}
                background={activeEffective.background}
                target={activeContrastPolicy.accent}
                targetLabel="UI"
                onChange={(value) => updatePalette("accentAlt", value)}
              />
              <ColorControl
                id={`${mode}-background`}
                label="Background color"
                value={activeRaw.background}
                effective={activeEffective.background}
                background={activeEffective.foreground}
                target={activeContrastPolicy.text}
                targetLabel={activeContrastPolicy.targetLabel}
                onChange={(value) => updatePalette("background", value)}
              />
            </div>
            <label className={styles.selectField}>
              <span>Contrast mode</span>
              <select
                value={activeRaw.contrast}
                data-testid={`${mode}-contrast`}
                onChange={(event) =>
                  updatePalette("contrast", event.target.value as ThemeContrastMode)
                }
              >
                <option value="soft">AA · Atmospheric</option>
                <option value="balanced">Enhanced · 5.5:1</option>
                <option value="high">AAA · Maximum</option>
                <option value="editorial">AA · Editorial surfaces</option>
              </select>
              <small>
                Applies the selected text target to colors, surfaces, borders, and buttons. WCAG
                contrast targets begin at AA.
              </small>
            </label>
          </ControlSection>

          <ControlSection
            eyebrow="03"
            title="Surfaces & blur"
            description="Public surface controls shared by both modes, plus one clearly separated admin-only edge setting."
          >
            <div className={styles.sliderGrid}>
              {surfaceControls.map((control) => (
                <RangeControl
                  key={control.token}
                  {...control}
                  value={draft.surface[control.token]}
                  onChange={(value) => updateSurface(control.token, value)}
                />
              ))}
            </div>
          </ControlSection>

          <ControlSection
            eyebrow="04"
            title="Decorative shapes"
            description="A restrained shared composition for the gallery and selected open spaces."
          >
            <div className={styles.shapePresetGrid} data-testid="shape-presets">
              {decorativeShapeOptions.map((option) => {
                const optionSettings = {
                  ...draft.decorativeShapes,
                  preset: option.preset
                };

                return (
                  <button
                    key={option.preset}
                    type="button"
                    aria-pressed={draft.decorativeShapes.preset === option.preset}
                    data-testid={`shape-preset-${option.preset}`}
                    onClick={() => updateDecorativeShape("preset", option.preset)}
                  >
                    <DecorativeShapes
                      className={styles.shapeOptionPreview}
                      palette={activeEffective}
                      placement="compact"
                      settings={optionSettings}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className={styles.shapeWorkbench}>
              <div className={styles.shapeLivePreview} data-testid="shape-live-preview">
                <header>
                  <span>Live preview</span>
                  <strong>{activeShapeOption.label}</strong>
                </header>
                <DecorativeShapes
                  palette={activeEffective}
                  placement="compact"
                  settings={draft.decorativeShapes}
                />
              </div>
              <div className={styles.shapeColorGrid}>
                <ShapeColorControl
                  id="shape-primary"
                  label="Primary color"
                  value={draft.decorativeShapes.primaryColor}
                  onChange={(value) => updateDecorativeShape("primaryColor", value)}
                />
                <ShapeColorControl
                  id="shape-secondary"
                  label="Secondary color"
                  value={draft.decorativeShapes.secondaryColor}
                  onChange={(value) => updateDecorativeShape("secondaryColor", value)}
                />
                <RangeControl
                  token="intensity"
                  label="Intensity / opacity"
                  helper="Shared vector presence across every selected placement."
                  min={0}
                  max={100}
                  unit="%"
                  value={draft.decorativeShapes.intensity}
                  onChange={(value) => updateDecorativeShape("intensity", value)}
                />
                <label className={styles.checkboxControl} htmlFor="shape-theme-palette">
                  <input
                    id="shape-theme-palette"
                    type="checkbox"
                    checked={draft.decorativeShapes.useThemePalette !== false}
                    data-testid="shape-theme-palette-checkbox"
                    onChange={(event) =>
                      updateDecorativeShape("useThemePalette", event.target.checked)
                    }
                  />
                  <span>
                    <strong>Include theme colors</strong>
                    <small>
                      Blend the two shape colors with the active theme accents and foreground.
                      The live preview and public page use the same palette.
                    </small>
                  </span>
                </label>
                <label className={styles.checkboxControl} htmlFor="shape-animated">
                  <input
                    id="shape-animated"
                    type="checkbox"
                    checked={draft.decorativeShapes.animated !== false}
                    data-testid="shape-animated-checkbox"
                    onChange={(event) =>
                      updateDecorativeShape("animated", event.target.checked)
                    }
                  />
                  <span>
                    <strong>Enable shape animations</strong>
                    <small>Subtle vector motion and light shimmer across page shapes.</small>
                  </span>
                </label>
                {draft.decorativeShapes.preset === "virtuoso" ? (
                  <div className={styles.angleControlBlock}>
                    <label>
                      <strong>Radiance burst origin & angle</strong>
                      <small>Select where the ray burst originates on the page section.</small>
                    </label>
                    <div className={styles.anglePresetGrid}>
                      {([
                        { label: "Bottom Center (Default)", value: "bottom-center" },
                        { label: "Bottom Left", value: "bottom-left" },
                        { label: "Bottom Right", value: "bottom-right" },
                        { label: "Top Center", value: "top-center" },
                        { label: "Top Left", value: "top-left" },
                        { label: "Top Right", value: "top-right" }
                      ] as const).map((angleOption) => (
                        <button
                          key={angleOption.value}
                          type="button"
                          className={styles.anglePresetButton}
                          aria-pressed={
                            (draft.decorativeShapes.angle ?? "bottom-center") === angleOption.value
                          }
                          onClick={() => updateDecorativeShape("angle", angleOption.value)}
                        >
                          {angleOption.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </ControlSection>

          <ControlSection
            eyebrow="05"
            title="Favicon"
            description="Choose one site icon design. Its resolved colors follow whichever theme mode is active."
            collapsible
            testId="favicon-section"
          >
            <FaviconStudio
              browserTitle={content.seo.title.trim() || content.siteTitle}
              effectiveTheme={activeEffective}
              mode={mode}
              onChange={updateFavicon}
              settings={draft.favicon}
            />
          </ControlSection>
        </div>

        <div className={styles.previewColumn}>
          <LiveThemePreview
            content={content}
            contentStatus={contentStatus}
            mode={mode}
            theme={draft}
          />

          <section className={styles.savePanel}>
            <div>
              <span>
                {contentStatus === "draft"
                  ? "Unsaved content"
                  : dirty
                    ? "Unsaved theme"
                    : "Saved configuration"}
              </span>
              <strong>
                {contentStatus === "draft"
                  ? "The preview includes content that is not public yet."
                  : dirty
                  ? "Previewing changes that are not public yet."
                  : "The editor and public site agree."}
              </strong>
            </div>
            <div>
              <button
                type="button"
                disabled={saving || !wallpaperIsValid}
                data-testid="theme-save"
                onClick={saveTheme}
              >
                {saving ? "Saving theme…" : "Save theme"}
              </button>
            </div>
            <ActionStatus state={saveState} />
          </section>

          <ThemeHistory
            revisions={history}
            onRestore={restoreTheme}
            onRestoreStock={restoreStockTheme}
            busy={restoring}
            status={restoreState}
          />
        </div>
      </div>
    </div>
  );
}

function ControlSection({
  children,
  collapsible = false,
  description,
  eyebrow,
  testId,
  title
}: {
  children: React.ReactNode;
  collapsible?: boolean;
  description: string;
  eyebrow: string;
  testId?: string;
  title: string;
}) {
  const heading = (
    <header>
      <span>{eyebrow}</span>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      {collapsible ? <i aria-hidden="true" /> : null}
    </header>
  );

  if (collapsible) {
    return (
      <details
        className={`${styles.controlSection} ${styles.collapsibleControlSection}`}
        data-testid={testId}
        open
      >
        <summary>{heading}</summary>
        <div className={styles.collapsibleControlBody}>{children}</div>
      </details>
    );
  }

  return (
    <section className={styles.controlSection} data-testid={testId}>
      {heading}
      {children}
    </section>
  );
}

function ColorControl({
  background,
  effective,
  id,
  label,
  onChange,
  target,
  targetLabel,
  value
}: {
  background: string;
  effective: string;
  id: string;
  label: string;
  onChange: (value: string) => void;
  target: number;
  targetLabel: string;
  value: string;
}) {
  const adjusted = effective.toLowerCase() !== value.toLowerCase();
  const ratio = contrastRatio(effective, background);
  const targetMet = ratio >= target;

  return (
    <div className={styles.colorControl}>
      <span>{label}</span>
      <span className={styles.colorInputRow}>
        <input
          id={`${id}-picker`}
          type="color"
          value={value}
          data-testid={`${id}-picker`}
          aria-label={`${label} color picker`}
          onChange={(event) => onChange(event.target.value)}
        />
        <label className={styles.hexInput} htmlFor={id}>
          <span className={styles.visuallyHidden}>{label} hexadecimal color</span>
          <input
            key={value}
            id={id}
            type="text"
            inputMode="text"
            defaultValue={value.toUpperCase()}
            pattern="^#[0-9A-Fa-f]{6}$"
            maxLength={7}
            spellCheck={false}
            data-testid={id}
            aria-label={`${label} hexadecimal color`}
            onChange={(event) => {
              if (/^#[0-9A-Fa-f]{6}$/.test(event.target.value)) {
                event.currentTarget.setCustomValidity("");
                onChange(event.target.value);
              } else {
                event.currentTarget.setCustomValidity(
                  "Enter a six-digit hexadecimal color, for example #D9A441."
                );
              }
            }}
            onBlur={(event) => {
              if (!/^#[0-9A-Fa-f]{6}$/.test(event.currentTarget.value)) {
                event.currentTarget.value = value.toUpperCase();
                event.currentTarget.setCustomValidity("");
              }
            }}
          />
        </label>
      </span>
      <small>
        <i style={{ background: effective }} />
        {adjusted ? `Rendered ${effective.toUpperCase()}` : "Rendered as selected"} ·{" "}
        {targetLabel} target {targetMet ? "met" : "not met"} · {ratio.toFixed(2)}:1
      </small>
    </div>
  );
}

function ShapeColorControl({
  id,
  label,
  onChange,
  value
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className={styles.shapeColorControl} htmlFor={id}>
      <span>{label}</span>
      <span>
        <input
          type="color"
          value={value}
          aria-label={`${label} color picker`}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          id={id}
          type="text"
          inputMode="text"
          value={value.toUpperCase()}
          pattern="^#[0-9A-Fa-f]{6}$"
          maxLength={7}
          spellCheck={false}
          data-testid={id}
          aria-label={`${label} hexadecimal color`}
          onChange={(event) => {
            if (/^#[0-9A-Fa-f]{6}$/.test(event.target.value)) {
              event.currentTarget.setCustomValidity("");
              onChange(event.target.value);
            } else {
              event.currentTarget.setCustomValidity(
                "Enter a six-digit hexadecimal color, for example #D9A441."
              );
            }
          }}
        />
      </span>
    </label>
  );
}

function RangeControl({
  helper,
  label,
  max,
  min,
  onChange,
  token,
  unit,
  value,
  variant,
  step = 1
}: {
  helper: string;
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  token: keyof ThemeSurfaceSettings | keyof DecorativeShapeSettings;
  unit: string;
  value: number;
  variant?: "admin";
  step?: number;
}) {
  const testId = `theme-${token}`;

  return (
    <label
      className={`${styles.rangeControl} ${variant === "admin" ? styles.adminBorderControl : ""}`}
    >
      <span>
        <strong>
          {label}
          {variant === "admin" ? (
            <em className={styles.adminControlBadge}>Admin UI</em>
          ) : null}
        </strong>
        <label className={styles.rangeNumber}>
          <span className={styles.visuallyHidden}>{label} value</span>
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            data-testid={testId}
            aria-label={`${label} value`}
            onChange={(event) => onChange(Number(event.target.value))}
          />
          <span aria-hidden="true">{unit}</span>
        </label>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        data-testid={`${testId}-slider`}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <small>{helper}</small>
    </label>
  );
}

function ThemeHistory({
  busy,
  onRestore,
  onRestoreStock,
  revisions,
  status
}: {
  busy: boolean;
  onRestore: (revisionId: string) => void;
  onRestoreStock: () => void;
  revisions: ThemeRevision[];
  status: SaveState;
}) {
  return (
    <section className={styles.historyPanel} data-testid="theme-history">
      <header>
        <div>
          <span>Revision archive</span>
          <h2>Three previous themes, always reversible.</h2>
        </div>
        <strong>{revisions.length} / 3</strong>
      </header>
      <article className={styles.stockThemeCard} data-testid="stock-theme-card">
        <div className={styles.stockThemeHeading}>
          <span>Stock theme</span>
          <strong>Approved production baseline</strong>
        </div>
        <div className={styles.historySwatches} aria-label="Stock theme colors">
          <i style={{ background: STOCK_SITE_THEME.background }} />
          <i style={{ background: STOCK_SITE_THEME.accent }} />
          <i style={{ background: STOCK_SITE_THEME.accentAlt }} />
          <i style={{ background: STOCK_SITE_THEME.light.background }} />
        </div>
        <small>
          {STOCK_SITE_THEME.contrast} / {STOCK_SITE_THEME.light.contrast} ·{" "}
          {STOCK_SITE_THEME.surface.borderRadius}px radius ·{" "}
          {STOCK_SITE_THEME.backgroundImage || STOCK_SITE_THEME.light.backgroundImage
            ? "background image"
            : "no background image"}
        </small>
        <button
          type="button"
          disabled={busy}
          data-testid="restore-stock-theme"
          aria-label="Restore the approved stock theme"
          onClick={onRestoreStock}
        >
          {busy ? "Restoring…" : "Restore stock"}
        </button>
      </article>
      {revisions.length === 0 ? (
        <div className={styles.historyEmpty}>
          <OrbitIcon />
          <strong>No previous themes yet.</strong>
          <p>Your first distinct save creates the first recovery point.</p>
        </div>
      ) : (
        <div className={styles.historyList}>
          {revisions.map((revision, index) => (
            <article
              key={revision.id}
              className={styles.historyCard}
              data-testid="theme-revision"
              data-revision-id={revision.id}
            >
              <span>{index === 0 ? "Newest backup" : `Backup ${index + 1}`}</span>
              <strong>{formatRevisionDate(revision.savedAt)}</strong>
              <div className={styles.historySwatches} aria-label="Theme colors">
                <i style={{ background: revision.theme.background }} />
                <i style={{ background: revision.theme.accent }} />
                <i style={{ background: revision.theme.accentAlt }} />
                <i style={{ background: revision.theme.light.background }} />
              </div>
              <small>
                {revision.theme.contrast} / {revision.theme.light.contrast} ·{" "}
                {revision.theme.surface.borderRadius}px radius ·{" "}
                {revision.theme.backgroundImage || revision.theme.light.backgroundImage
                  ? "background image"
                  : "no background image"}
              </small>
              <button type="button" disabled={busy} onClick={() => onRestore(revision.id)}>
                {busy ? "Restoring…" : "Restore"}
              </button>
            </article>
          ))}
        </div>
      )}
      <ActionStatus state={status} />
    </section>
  );
}

function ActionStatus({ state }: { state: SaveState }) {
  if (!state.message) return <span className={styles.statusReserve} aria-hidden="true" />;

  return (
    <p
      className={state.ok ? styles.statusSuccess : styles.statusError}
      role="status"
      aria-live="polite"
    >
      {state.message}
    </p>
  );
}

const revisionDateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City"
});

function formatRevisionDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Saved theme" : revisionDateFormatter.format(date);
}

async function processWallpaper(
  file: File,
  onProgress: (message: string) => void
): Promise<{ dataUrl: string; suggestions: PaletteSuggestion[] }> {
  if (!/^image\/(?:avif|jpeg|png|webp)$/i.test(file.type)) {
    throw new Error("Choose a JPG, PNG, WebP, or AVIF image.");
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error("That image is over 12 MB. Choose a smaller source file.");
  }

  const source = await readFileAsDataUrl(file);
  onProgress("Decoding the image and removing camera-sized dimensions…");
  const image = await loadImage(source);
  const maximumPixels = 32_000_000;

  if (image.naturalWidth * image.naturalHeight > maximumPixels) {
    throw new Error("That image has too many pixels to process safely in the browser.");
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new Error("Image processing is unavailable in this browser.");
  }

  let longestSide = Math.min(1800, Math.max(image.naturalWidth, image.naturalHeight));
  let dataUrl = "";

  for (let attempt = 0; attempt < 7; attempt += 1) {
    const scale = longestSide / Math.max(image.naturalWidth, image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    dataUrl = canvas.toDataURL("image/webp", Math.max(0.56, 0.84 - attempt * 0.05));

    if (dataUrl.length <= 680_000) break;
    longestSide *= 0.84;
  }

  if (!sanitizeWallpaperUrl(dataUrl)) {
    throw new Error("The processed image is still too large. Try a simpler or smaller image.");
  }

  onProgress("Extracting editorial palette suggestions…");
  const suggestions = extractPaletteSuggestions(context, canvas.width, canvas.height);
  return { dataUrl, suggestions };
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("The image could not be read."));
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The selected file is not a readable image."));
    image.src = source;
  });
}

function extractPaletteSuggestions(
  sourceContext: CanvasRenderingContext2D,
  sourceWidth: number,
  sourceHeight: number
): PaletteSuggestion[] {
  const sample = document.createElement("canvas");
  sample.width = 64;
  sample.height = 64;
  const context = sample.getContext("2d", { willReadFrequently: true });

  if (!context) return fallbackSuggestions();

  context.drawImage(sourceContext.canvas, 0, 0, sourceWidth, sourceHeight, 0, 0, 64, 64);
  const pixels = context.getImageData(0, 0, 64, 64).data;
  const colors: Array<{ h: number; s: number; l: number; score: number }> = [];

  for (let index = 0; index < pixels.length; index += 16) {
    if (pixels[index + 3] < 180) continue;
    const hsl = rgbToHsl(pixels[index], pixels[index + 1], pixels[index + 2]);
    if (hsl.l < 8 || hsl.l > 92 || hsl.s < 12) continue;
    colors.push({ ...hsl, score: hsl.s * (100 - Math.abs(hsl.l - 52)) });
  }

  const base = colors.sort((first, second) => second.score - first.score)[0] ?? {
    h: 276,
    s: 72,
    l: 54
  };
  const worlds = [
    { label: "Stage", hue: base.h, secondary: base.h + 154 },
    { label: "Copper", hue: base.h - 34, secondary: base.h + 42 },
    { label: "Editorial", hue: base.h + 42, secondary: base.h + 198 }
  ];

  return worlds.map((world, index) => ({
    label: world.label,
    dark: {
      accent: hslToHex(world.hue, Math.max(68, base.s), 58),
      accentAlt: hslToHex(world.secondary, Math.max(58, base.s - 8), 56),
      background: hslToHex(world.hue - 18, 28, 8 + index * 2)
    },
    light: {
      accent: hslToHex(world.hue, Math.max(60, base.s - 8), 38),
      accentAlt: hslToHex(world.secondary, Math.max(50, base.s - 16), 34),
      background: hslToHex(world.hue - 18, 14, 96 - index)
    }
  }));
}

function fallbackSuggestions(): PaletteSuggestion[] {
  return [
    {
      label: "Stage",
      dark: { accent: "#d8a34a", accentAlt: "#4cb8a9", background: "#120f0d" },
      light: { accent: "#7a4d00", accentAlt: "#00695c", background: "#f7f2e8" }
    }
  ];
}

function rgbToHsl(redValue: number, greenValue: number, blueValue: number) {
  const red = redValue / 255;
  const green = greenValue / 255;
  const blue = blueValue / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const lightness = (maximum + minimum) / 2;
  const delta = maximum - minimum;

  if (delta === 0) return { h: 0, s: 0, l: lightness * 100 };

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  const hue =
    maximum === red
      ? 60 * (((green - blue) / delta) % 6)
      : maximum === green
        ? 60 * ((blue - red) / delta + 2)
        : 60 * ((red - green) / delta + 4);

  return { h: (hue + 360) % 360, s: saturation * 100, l: lightness * 100 };
}

function hslToHex(hueValue: number, saturationValue: number, lightnessValue: number) {
  const hue = ((hueValue % 360) + 360) % 360;
  const saturation = Math.max(0, Math.min(100, saturationValue)) / 100;
  const lightness = Math.max(0, Math.min(100, lightnessValue)) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = lightness - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (hue < 60) [red, green] = [chroma, x];
  else if (hue < 120) [red, green] = [x, chroma];
  else if (hue < 180) [green, blue] = [chroma, x];
  else if (hue < 240) [green, blue] = [x, chroma];
  else if (hue < 300) [red, blue] = [x, chroma];
  else [red, blue] = [chroma, x];

  return `#${[red, green, blue]
    .map((value) =>
      Math.round((value + match) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}
