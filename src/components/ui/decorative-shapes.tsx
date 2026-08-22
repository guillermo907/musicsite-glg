import { useId, type CSSProperties } from "react";
import type {
  DecorativeShapePreset,
  DecorativeShapeSettings
} from "@/lib/types";
import styles from "./decorative-shapes.module.scss";

function svgNumber(value: number, precision = 2) {
  return Number(value.toFixed(precision));
}

const shapeColors = [
  "var(--shape-primary-local)",
  "var(--shape-theme-primary-local)",
  "var(--shape-secondary-local)",
  "var(--shape-theme-secondary-local)",
  "var(--shape-theme-foreground-local)"
] as const;

const radianceRays = Array.from({ length: 72 }, (_, index) => {
  const progress = index / 71;
  const angle = -3.03 + progress * 2.82 + Math.sin(index * 1.73) * 0.008;
  const reach = 1940 + (index % 9) * 38;
  const originX = 286 + ((index % 5) - 2) * 2.4;
  const originY = 1270 + ((index % 4) - 1.5) * 3;

  return {
    x1: originX,
    y1: originY,
    x2: svgNumber(originX + Math.cos(angle) * reach),
    y2: svgNumber(originY + Math.sin(angle) * reach),
    color: shapeColors[index % shapeColors.length],
    opacity: svgNumber(0.18 + (index % 7) * 0.072, 3)
  };
});

const counterpointUpper = Array.from({ length: 19 }, (_, index) => {
  const y = 70 + index * 46;
  const lift = ((index % 5) - 2) * 18;
  return {
    d: `M-260 ${y + 170} C130 ${y - 170 + lift} 420 ${y + 245 - lift} 770 ${y + 22} C1110 ${y - 215 + lift} 1400 ${y + 178 - lift} 1880 ${y - 80}`,
    color: shapeColors[index % shapeColors.length]
  };
});

const counterpointLower = Array.from({ length: 13 }, (_, index) => {
  const y = 250 + index * 54;
  const drift = ((index % 4) - 1.5) * 24;
  return {
    d: `M-240 ${y - 90} C180 ${y + 270 + drift} 520 ${y - 220 - drift} 895 ${y + 42} C1210 ${y + 260 - drift} 1515 ${y - 165 + drift} 1860 ${y + 110}`,
    color: shapeColors[(index + 2) % shapeColors.length]
  };
});

const auroraVeils = [
  "M-320 100 C70 20 310 305 650 265 C1040 218 1210 -38 1920 175",
  "M-320 245 C130 118 350 438 710 368 C1090 292 1320 72 1920 292",
  "M-320 410 C105 245 405 550 770 480 C1145 408 1395 214 1920 398",
  "M-320 584 C125 392 430 690 825 615 C1190 545 1450 356 1920 526",
  "M-320 755 C105 545 480 825 882 758 C1250 695 1510 522 1920 674",
  "M-320 930 C120 690 510 972 948 904 C1305 848 1555 696 1920 826"
];

type DecorativeShapePalette = {
  accent: string;
  accentAlt: string;
  foreground: string;
};

export type DecorativeShapePlacement =
  | "gallery"
  | "services"
  | "testimonials"
  | "preview"
  | "compact";

type DecorativeShapesProps = {
  placement: DecorativeShapePlacement;
  settings: DecorativeShapeSettings;
  palette?: DecorativeShapePalette;
  className?: string;
};

export const decorativeShapeOptions: Array<{
  label: string;
  preset: DecorativeShapePreset;
  description: string;
}> = [
  {
    label: "Radiance",
    preset: "radiance",
    description: "A cinematic field of strings opening from one luminous origin."
  },
  {
    label: "Fretwork",
    preset: "fretwork",
    description: "Architectural rails and frets composed with disciplined geometry."
  },
  {
    label: "Refraction",
    preset: "refraction",
    description: "Overlapping spectral planes that bend color through the page."
  },
  {
    label: "Strata",
    preset: "strata",
    description: "Two continuous filament voices weaving without ornamental clutter."
  },
  {
    label: "Silk",
    preset: "silk",
    description: "Layered veils of light with a slow, expansive stage presence."
  }
];

export function DecorativeShapes({
  className,
  palette,
  placement,
  settings
}: DecorativeShapesProps) {
  const rawId = useId();
  const gradientId = `shape-gradient-${rawId.replaceAll(":", "")}`;
  const rootClassName = [styles.root, styles[placement], className]
    .filter(Boolean)
    .join(" ");
  const style = {
    "--shape-primary-local": settings.primaryColor,
    "--shape-secondary-local": settings.secondaryColor,
    "--shape-theme-primary-local": palette?.accent ?? "var(--accent)",
    "--shape-theme-secondary-local": palette?.accentAlt ?? "var(--accent-alt)",
    "--shape-theme-foreground-local": palette?.foreground ?? "var(--foreground)",
    "--shape-opacity-local": String(settings.intensity / 100)
  } as CSSProperties;

  return (
    <div
      className={rootClassName}
      data-shape-placement={placement}
      data-shape-preset={settings.preset}
      style={style}
      aria-hidden="true"
    >
      <svg
        fill="none"
        focusable="false"
        preserveAspectRatio="none"
        viewBox="0 0 1600 1180"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="24%" x2="100%" y2="76%">
            <stop offset="0%" stopColor="var(--shape-secondary-local)" />
            <stop offset="24%" stopColor="var(--shape-theme-primary-local)" />
            <stop offset="49%" stopColor="var(--shape-primary-local)" />
            <stop offset="73%" stopColor="var(--shape-theme-secondary-local)" />
            <stop offset="100%" stopColor="var(--shape-secondary-local)" />
          </linearGradient>
          <linearGradient id={`${gradientId}-reverse`} x1="100%" y1="12%" x2="0%" y2="88%">
            <stop offset="0%" stopColor="var(--shape-theme-primary-local)" />
            <stop offset="34%" stopColor="var(--shape-secondary-local)" />
            <stop offset="66%" stopColor="var(--shape-theme-secondary-local)" />
            <stop offset="100%" stopColor="var(--shape-primary-local)" />
          </linearGradient>
          <radialGradient id={`${gradientId}-radial`} cx="18%" cy="100%" r="78%">
            <stop offset="0%" stopColor="var(--shape-theme-secondary-local)" stopOpacity="0.76" />
            <stop offset="32%" stopColor="var(--shape-primary-local)" stopOpacity="0.38" />
            <stop offset="68%" stopColor="var(--shape-theme-primary-local)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--shape-secondary-local)" stopOpacity="0" />
          </radialGradient>
          <filter
            id={`${gradientId}-blur`}
            colorInterpolationFilters="sRGB"
            filterUnits="userSpaceOnUse"
            primitiveUnits="userSpaceOnUse"
            x="-560"
            y="-520"
            width="2720"
            height="2220"
          >
            <feGaussianBlur stdDeviation="42" />
          </filter>
        </defs>

        {settings.preset === "radiance" ? (
          <g className={styles.radiance}>
            <path
              className={styles.radianceBloom}
              d="M-140 1340 C40 980 420 950 655 1270"
              filter={`url(#${gradientId}-blur)`}
              stroke={`url(#${gradientId}-radial)`}
            />
            <g className={styles.radianceFine}>
              {radianceRays.map((ray, index) => (
                <line
                  key={`ray-${index}`}
                  x1={ray.x1}
                  y1={ray.y1}
                  x2={ray.x2}
                  y2={ray.y2}
                  opacity={ray.opacity}
                  stroke={ray.color}
                />
              ))}
            </g>
            <g className={styles.radianceBright} data-shape-dominant="true">
              {radianceRays.filter((_, index) => index % 8 === 1).map((ray, index) => (
                <line
                  key={`bright-ray-${index}`}
                  x1={ray.x1}
                  y1={ray.y1}
                  x2={ray.x2}
                  y2={ray.y2}
                  stroke={`url(#${gradientId})`}
                />
              ))}
            </g>
          </g>
        ) : null}

        {settings.preset === "fretwork" ? (
          <g className={styles.fretwork} transform="rotate(-4 800 590)">
            <path data-shape-dominant="true" d="M-360 300H1960M-360 430H1960M-360 560H1960M-360 690H1960M-360 820H1960" stroke={`url(#${gradientId})`} />
            <path d="M-80 240V930M180 240V880M430 240V880M735 240V880M1090 240V880M1450 240V880M1710 210V920" stroke={`url(#${gradientId}-reverse)`} />
            <path d="M-80 690H180M180 560H430M430 760H735M735 430H1090M1090 690H1450M1450 510H1710" stroke="var(--shape-theme-primary-local)" />
          </g>
        ) : null}

        {settings.preset === "refraction" ? (
          <g className={styles.refraction}>
            <path className={styles.prismBloom} d="M-320 1400 L520 -220 L845 -220 L1780 1400 Z" fill={`url(#${gradientId}-radial)`} filter={`url(#${gradientId}-blur)`} />
            <path d="M-360 1400 L350 -220 L610 -220 L90 1400 Z" fill="var(--shape-theme-primary-local)" />
            <path d="M70 1400 L570 -220 L820 -220 L460 1400 Z" fill="var(--shape-primary-local)" />
            <path d="M430 1400 L780 -220 L1040 -220 L860 1400 Z" fill="var(--shape-secondary-local)" />
            <path d="M820 1400 L995 -220 L1280 -220 L1270 1400 Z" fill="var(--shape-theme-secondary-local)" />
            <path d="M1230 1400 L1230 -220 L1540 -220 L1880 1400 Z" fill="var(--shape-theme-primary-local)" />
            <path className={styles.prismSeams} data-shape-dominant="true" d="M-360 1400L610 -220M70 1400L820 -220M430 1400L1040 -220M820 1400L1280 -220M1230 1400L1540 -220M1880 1400L1760 -220" stroke={`url(#${gradientId})`} />
          </g>
        ) : null}

        {settings.preset === "strata" ? (
          <g className={styles.strata}>
            <path className={styles.counterpointBloom} d={counterpointUpper[9].d} filter={`url(#${gradientId}-blur)`} stroke={`url(#${gradientId})`} />
            <g className={styles.counterpointUpper} data-shape-dominant="true">
              {counterpointUpper.map((filament, index) => (
                <path key={`upper-${index}`} d={filament.d} stroke={filament.color} />
              ))}
            </g>
            <g className={styles.counterpointLower}>
              {counterpointLower.map((filament, index) => (
                <path key={`lower-${index}`} d={filament.d} stroke={filament.color} />
              ))}
            </g>
          </g>
        ) : null}

        {settings.preset === "silk" ? (
          <g className={styles.silk}>
            <path className={styles.auroraBloom} d={auroraVeils[2]} filter={`url(#${gradientId}-blur)`} stroke={`url(#${gradientId})`} />
            {auroraVeils.map((path, index) => (
              <path
                className={index === 2 ? styles.auroraDominant : styles.auroraVeil}
                data-shape-dominant={index === 2 ? "true" : undefined}
                key={`veil-${index}`}
                d={path}
                stroke={index % 2 === 0 ? `url(#${gradientId})` : `url(#${gradientId}-reverse)`}
              />
            ))}
            <path className={styles.auroraTrace} d="M-280 710 C170 490 470 790 840 706 C1215 620 1470 486 1900 626" stroke="var(--shape-theme-foreground-local)" />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
