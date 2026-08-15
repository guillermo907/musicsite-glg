import { useId, type CSSProperties } from "react";
import type {
  DecorativeShapePreset,
  DecorativeShapeSettings
} from "@/lib/types";
import styles from "./decorative-shapes.module.scss";

function svgNumber(value: number, precision = 2) {
  return Number(value.toFixed(precision));
}

const radianceRays = Array.from({ length: 58 }, (_, index) => {
  const progress = index / 57;
  const angle = -2.96 + progress * 2.74 + Math.sin(index * 1.73) * 0.009;
  const reach = 1920 + (index % 7) * 44;
  const originX = 292 + ((index % 5) - 2) * 3;
  const originY = 1262 + ((index % 4) - 1.5) * 4;

  return {
    x1: originX,
    y1: originY,
    x2: svgNumber(originX + Math.cos(angle) * reach),
    y2: svgNumber(originY + Math.sin(angle) * reach),
    color: index % 3 === 0 ? "var(--shape-secondary-local)" : "var(--shape-primary-local)",
    opacity: svgNumber(0.2 + (index % 6) * 0.075, 3)
  };
});

const radianceSignals = radianceRays
  .filter((_, index) => index % 6 === 2)
  .map((ray, index) => {
    const progress = 0.44 + (index % 5) * 0.085;

    return {
      cx: svgNumber(ray.x1 + (ray.x2 - ray.x1) * progress),
      cy: svgNumber(ray.y1 + (ray.y2 - ray.y1) * progress),
      color: index % 2 === 0 ? "var(--shape-secondary-local)" : "var(--shape-primary-local)",
      radius: 4 + (index % 3) * 2
    };
  });

const harmonicFilaments = Array.from({ length: 24 }, (_, index) => {
  const y = 92 + index * 43;
  const lift = ((index % 6) - 2.5) * 17;
  const counter = ((index % 5) - 2) * 21;

  return `M-260 ${y} C130 ${y - 238 + lift} 430 ${y + 262 - lift} 770 ${y + 18} C1085 ${y - 226 + counter} 1395 ${y + 238 - counter} 1870 ${y - 34}`;
});

const harmonicNodes = [
  { cx: 188, cy: 390, radius: 7 },
  { cx: 438, cy: 650, radius: 4 },
  { cx: 704, cy: 478, radius: 6 },
  { cx: 916, cy: 765, radius: 8 },
  { cx: 1168, cy: 420, radius: 5 },
  { cx: 1392, cy: 692, radius: 7 },
  { cx: 1608, cy: 510, radius: 4 }
];

export type DecorativeShapePlacement =
  | "gallery"
  | "services"
  | "testimonials"
  | "preview"
  | "compact";

type DecorativeShapesProps = {
  placement: DecorativeShapePlacement;
  settings: DecorativeShapeSettings;
  className?: string;
};

export const decorativeShapeOptions: Array<{
  label: string;
  preset: DecorativeShapePreset;
  description: string;
}> = [
  {
    label: "Natural",
    preset: "natural",
    description: "A broad, organic ribbon with a fine signal trace."
  },
  {
    label: "Cadence",
    preset: "cadence",
    description: "Measured pulses that rise and fall like phrased beats."
  },
  {
    label: "Fretwork",
    preset: "fretwork",
    description: "Angled rails and frets built from disciplined geometry."
  },
  {
    label: "Radiance",
    preset: "radiance",
    description: "A luminous fan of strings, signals, and stage-light energy."
  },
  {
    label: "Harmonics",
    preset: "harmonics",
    description: "Layered filaments that cross like vibrating overtones."
  }
];

export function DecorativeShapes({
  className,
  placement,
  settings
}: DecorativeShapesProps) {
  const rawId = useId();
  const gradientId = `shape-gradient-${rawId.replaceAll(":", "")}`;
  const rootClassName = [
    styles.root,
    styles[placement],
    className
  ].filter(Boolean).join(" ");
  const style = {
    "--shape-primary-local": settings.primaryColor,
    "--shape-secondary-local": settings.secondaryColor,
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
          <linearGradient id={gradientId} x1="0%" y1="28%" x2="100%" y2="72%">
            <stop offset="0%" stopColor="var(--shape-secondary-local)" />
            <stop offset="46%" stopColor="var(--shape-primary-local)" />
            <stop offset="100%" stopColor="var(--shape-secondary-local)" />
          </linearGradient>
          <radialGradient id={`${gradientId}-radial`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--shape-secondary-local)" stopOpacity="0.86" />
            <stop offset="38%" stopColor="var(--shape-primary-local)" stopOpacity="0.36" />
            <stop offset="100%" stopColor="var(--shape-primary-local)" stopOpacity="0" />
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

        {settings.preset === "natural" ? (
          <g className={styles.natural}>
            <path
              className={styles.bloom}
              d="M-180 150 C180 -40 390 95 515 340 C685 674 840 785 1070 530 C1280 298 1405 30 1770 250"
              filter={`url(#${gradientId}-blur)`}
              stroke={`url(#${gradientId})`}
            />
            <path
              className={styles.band}
              data-shape-dominant="true"
              d="M-180 150 C180 -40 390 95 515 340 C685 674 840 785 1070 530 C1280 298 1405 30 1770 250"
              stroke={`url(#${gradientId})`}
            />
            <path
              className={styles.core}
              d="M-180 150 C180 -40 390 95 515 340 C685 674 840 785 1070 530 C1280 298 1405 30 1770 250"
              stroke={`url(#${gradientId})`}
            />
            <path
              className={styles.signal}
              d="M-120 235 C215 82 370 182 487 400 C650 705 834 860 1118 575 C1325 366 1450 160 1710 300"
              stroke="var(--shape-secondary-local)"
            />
          </g>
        ) : null}

        {settings.preset === "cadence" ? (
          <g className={styles.cadence}>
            <path data-shape-dominant="true" d="M-30 760 C120 760 120 320 270 320 S420 870 570 870 720 245 870 245 1020 790 1170 790 1320 410 1630 410" stroke={`url(#${gradientId})`} />
            <path d="M-20 830 C155 830 150 495 305 495 S470 925 630 925 780 425 945 425 1090 860 1260 860 1380 590 1630 590" stroke="var(--shape-secondary-local)" />
            <path d="M55 720V905M270 310V916M570 650V950M870 235V922M1170 610V934M1465 380V910" stroke="var(--shape-primary-local)" />
            <g fill="var(--shape-secondary-local)" stroke="none">
              <circle cx="270" cy="320" r="12" />
              <circle cx="870" cy="245" r="12" />
              <circle cx="1465" cy="410" r="12" />
            </g>
          </g>
        ) : null}

        {settings.preset === "fretwork" ? (
          <g className={styles.fretwork} transform="rotate(-4 800 590)">
            <path data-shape-dominant="true" d="M-360 300H1960M-360 430H1960M-360 560H1960M-360 690H1960M-360 820H1960" stroke={`url(#${gradientId})`} />
            <path d="M180 240V880M430 240V880M735 240V880M1090 240V880M1450 240V880" stroke="var(--shape-secondary-local)" />
            <path d="M180 560H430M735 430H1090M1090 690H1450" stroke="var(--shape-primary-local)" />
            <g fill="var(--shape-primary-local)" stroke="none">
              <circle cx="305" cy="560" r="13" />
              <circle cx="913" cy="430" r="13" />
              <circle cx="1270" cy="690" r="13" />
            </g>
          </g>
        ) : null}

        {settings.preset === "radiance" ? (
          <g className={styles.radiance}>
            <circle
              className={styles.radianceBloom}
              cx="292"
              cy="1262"
              r="315"
              fill={`url(#${gradientId}-radial)`}
              filter={`url(#${gradientId}-blur)`}
              stroke="none"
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
              {radianceRays.filter((_, index) => index % 7 === 1).map((ray, index) => (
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
            <g className={styles.radianceSignals} stroke="none">
              {radianceSignals.map((signal, index) => (
                <circle
                  key={`signal-${index}`}
                  cx={signal.cx}
                  cy={signal.cy}
                  r={signal.radius}
                  fill={signal.color}
                />
              ))}
            </g>
          </g>
        ) : null}

        {settings.preset === "harmonics" ? (
          <g className={styles.harmonics}>
            <path
              className={styles.harmonicBloom}
              d={harmonicFilaments[11]}
              filter={`url(#${gradientId}-blur)`}
              stroke={`url(#${gradientId})`}
            />
            <g className={styles.harmonicField}>
              {harmonicFilaments.map((path, index) => (
                <path
                  key={`filament-${index}`}
                  d={path}
                  stroke={index % 3 === 0
                    ? "var(--shape-secondary-local)"
                    : "var(--shape-primary-local)"}
                />
              ))}
            </g>
            <g className={styles.harmonicFundamentals} data-shape-dominant="true">
              {[2, 7, 12, 17, 22].map((index) => (
                <path
                  key={`fundamental-${index}`}
                  d={harmonicFilaments[index]}
                  stroke={`url(#${gradientId})`}
                />
              ))}
            </g>
            <g className={styles.harmonicNodes} stroke="none">
              {harmonicNodes.map((node, index) => (
                <circle
                  key={`harmonic-node-${index}`}
                  cx={node.cx}
                  cy={node.cy}
                  r={node.radius}
                  fill={index % 2 === 0
                    ? "var(--shape-secondary-local)"
                    : "var(--shape-primary-local)"}
                />
              ))}
            </g>
          </g>
        ) : null}
      </svg>
    </div>
  );
}
