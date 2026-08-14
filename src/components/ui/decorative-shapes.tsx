import { useId, type CSSProperties } from "react";
import type {
  DecorativeShapePreset,
  DecorativeShapeSettings
} from "@/lib/types";
import styles from "./decorative-shapes.module.scss";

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
    label: "Orbit",
    preset: "orbit",
    description: "Offset ellipses and satellites with quiet spatial pull."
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

        {settings.preset === "orbit" ? (
          <g className={styles.orbit} transform="rotate(-13 800 590)">
            <ellipse data-shape-dominant="true" cx="760" cy="560" rx="620" ry="290" stroke={`url(#${gradientId})`} />
            <ellipse cx="760" cy="560" rx="445" ry="205" stroke="var(--shape-secondary-local)" />
            <ellipse cx="760" cy="560" rx="270" ry="122" stroke="var(--shape-primary-local)" />
            <path d="M146 562C320 748 560 838 820 824" stroke="var(--shape-primary-local)" />
            <circle cx="1267" cy="398" r="20" fill="var(--shape-primary-local)" stroke="none" />
            <circle cx="388" cy="699" r="11" fill="var(--shape-secondary-local)" stroke="none" />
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
      </svg>
    </div>
  );
}
