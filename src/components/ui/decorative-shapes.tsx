import { useEffect, useId, useRef, type CSSProperties } from "react";
import type {
  DecorativeShapePreset,
  DecorativeShapeSettings,
  RadianceAnglePreset
} from "@/lib/types";
import styles from "./decorative-shapes.module.scss";

function svgNumber(value: number, precision = 2) {
  return Number(value.toFixed(precision));
}

function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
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

// Polyphony: Concentric acoustic soundhole rings and resonant harmonic curves
const polyphonyRings = Array.from({ length: 14 }, (_, index) => {
  const radius = 180 + index * 52;
  return {
    radius,
    color: shapeColors[index % shapeColors.length],
    opacity: svgNumber(0.18 + (index % 5) * 0.08),
    width: index % 3 === 0 ? 2.5 : 1.2
  };
});

const polyphonyCurves = [
  "M-280 340 C180 120 580 840 1020 380 C1420 120 1720 640 1920 380",
  "M-280 500 C220 280 620 960 1100 480 C1480 200 1750 780 1920 520",
  "M-280 660 C280 440 560 1060 1060 620 C1420 360 1780 900 1920 660"
];

// Tremolo: Oscillating tone envelope ribbons and acoustic guide rails
const tremoloRibbons = Array.from({ length: 11 }, (_, index) => {
  const y = 180 + index * 68;
  const amp = 45 + (index % 4) * 25;
  return {
    d: `M-280 ${y} Q250 ${y - amp} 650 ${y + amp} T1450 ${y - amp} T1920 ${y}`,
    color: shapeColors[index % shapeColors.length],
    width: index % 3 === 0 ? 3.2 : 1.5,
    opacity: svgNumber(0.24 + (index % 5) * 0.1)
  };
});

const tremoloGuideRails = Array.from({ length: 16 }, (_, index) => {
  const x = -100 + index * 125;
  return {
    x1: x,
    y1: 200,
    x2: x + 180,
    y2: 980,
    color: shapeColors[index % shapeColors.length],
    opacity: svgNumber(0.12 + (index % 4) * 0.06)
  };
});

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
  },
  {
    label: "Polyphony",
    preset: "polyphony",
    description: "Concentric acoustic soundhole rings and resonant harmonic curves."
  },
  {
    label: "Tremolo",
    preset: "tremolo",
    description: "Oscillating tone envelope ribbons and acoustic guide rails."
  },
  {
    label: "Virtuoso",
    preset: "virtuoso",
    description: "A high-performance upward fan burst matching SignalBurst (PULSO / 04)."
  }
];

function VirtuosoBurstCanvas({
  isAnimated,
  palette,
  placement,
  settings
}: {
  isAnimated: boolean;
  placement: DecorativeShapePlacement;
  settings: DecorativeShapeSettings;
  palette?: DecorativeShapePalette;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const angleMode = settings.angle ?? "bottom-center";

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      return;
    }
    if (!ctx) return;

    const context = ctx;
    let animationFrameId = 0;
    let elapsed = 0;
    let lastTime = 0;
    let inView = true;

    // Origin angle configuration
    let originXFactor = 0.5;
    let originYFactor = 1.0;
    let minAngle = -170;
    let maxAngle = -10;

    if (angleMode === "bottom-left") {
      originXFactor = 0.05;
      originYFactor = 1.0;
      minAngle = -95;
      maxAngle = 5;
    } else if (angleMode === "bottom-right") {
      originXFactor = 0.95;
      originYFactor = 1.0;
      minAngle = -185;
      maxAngle = -85;
    } else if (angleMode === "top-center") {
      originXFactor = 0.5;
      originYFactor = 0.0;
      minAngle = 10;
      maxAngle = 170;
    } else if (angleMode === "top-left") {
      originXFactor = 0.05;
      originYFactor = 0.0;
      minAngle = -5;
      maxAngle = 95;
    } else if (angleMode === "top-right") {
      originXFactor = 0.95;
      originYFactor = 0.0;
      minAngle = 85;
      maxAngle = 185;
    }

    const random = mulberry32(0x4f1a9d);
    const targetCount = 148;

    const baseRays = Array.from({ length: targetCount }, (_, index) => {
      const position = index / (targetCount - 1);
      const clustered =
        0.5 + Math.sign(position - 0.5) * Math.pow(Math.abs(position - 0.5) * 2, 1.13) * 0.5;
      const angleJitter = (random() - 0.5) * 2.1;
      const lengthBias = Math.pow(random(), 0.72);
      const strongRay = random() > 0.7;
      const colorRoll = random();
      let colorRole = 4;
      if (strongRay) {
        colorRole = colorRoll < 0.32 ? 0 : colorRoll < 0.62 ? 1 : colorRoll < 0.87 ? 2 : 3;
      } else if (colorRoll > 0.84) {
        colorRole = colorRoll > 0.95 ? 3 : 2;
      }

      return {
        angleAmplitude: ((0.5 + random() * 1.5) * Math.PI) / 180,
        angularFrequency: (Math.PI * 2) / (10 + random() * 12),
        baseAngle: ((minAngle + clustered * (maxAngle - minAngle) + angleJitter) * Math.PI) / 180,
        colorRole,
        endpointRadius: 1.2 + random() * 1.6,
        lineWidth: strongRay ? 1.8 + random() * 0.75 : 0.7 + random() * 0.6,
        opacity: strongRay ? 0.46 + random() * 0.38 : 0.14 + random() * 0.25,
        phase: random() * Math.PI * 2,
        phaseSecondary: random() * Math.PI * 2,
        radialAmplitude: 0.03 + random() * 0.06,
        radialFrequency: (Math.PI * 2) / (7 + random() * 11),
        lengthFactor: 0.34 + lengthBias * 0.69,
        sourceX: (random() - 0.5) * 3.2,
        sourceY: (random() - 0.5) * 1.8
      };
    });

    function getColors() {
      return [
        settings.primaryColor,
        settings.secondaryColor,
        palette?.accent ?? "var(--accent)",
        palette?.accentAlt ?? "var(--accent-alt)",
        palette?.foreground ?? "var(--foreground)"
      ];
    }

    function render(time: number) {
      if (!canvas || !container) return;
      const width = container.clientWidth || 300;
      const height = container.clientHeight || 150;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);

      const colors = getColors();
      const originX = width * originXFactor;
      const originY = height * originYFactor;
      const maxRadius = Math.hypot(width * 0.65, height * 0.95);
      const globalLean = Math.sin((time / 18.4) * Math.PI * 2) * ((4.2 * Math.PI) / 180);

      // Radial Bloom behind burst
      const bloom = context.createRadialGradient(
        originX,
        originY,
        0,
        originX,
        originY,
        maxRadius * 0.65
      );
      bloom.addColorStop(0, settings.primaryColor + "45");
      bloom.addColorStop(0.4, settings.secondaryColor + "18");
      bloom.addColorStop(1, "transparent");
      context.fillStyle = bloom;
      context.fillRect(0, 0, width, height);

      context.lineCap = "round";

      for (let i = 0; i < baseRays.length; i++) {
        const ray = baseRays[i];
        const radialWave =
          Math.sin(time * ray.radialFrequency + ray.phase) +
          Math.sin(time * ray.radialFrequency * 0.43 + ray.phaseSecondary) * 0.34;
        const angularWave =
          Math.sin(time * ray.angularFrequency + ray.phaseSecondary) +
          Math.sin(time * ray.angularFrequency * 0.37 + ray.phase) * 0.28;
        const length = maxRadius * ray.lengthFactor * (1 + radialWave * ray.radialAmplitude);
        const angle = ray.baseAngle + globalLean + angularWave * ray.angleAmplitude;

        const sx = originX + ray.sourceX;
        const sy = originY + ray.sourceY;
        const ex = sx + Math.cos(angle) * length;
        const ey = sy + Math.sin(angle) * length;
        const color = colors[ray.colorRole % colors.length];

        context.globalAlpha = ray.opacity;
        context.strokeStyle = color;
        context.lineWidth = ray.lineWidth;
        context.beginPath();
        context.moveTo(sx, sy);
        context.lineTo(ex, ey);
        context.stroke();

        // Endpoint Dot
        context.globalAlpha = Math.min(0.96, ray.opacity + 0.18);
        context.fillStyle = color;
        context.beginPath();
        context.arc(ex, ey, ray.endpointRadius, 0, Math.PI * 2);
        context.fill();
      }

      // Origin Core Dot
      context.globalAlpha = 1;
      context.fillStyle = settings.primaryColor;
      context.beginPath();
      context.arc(originX, originY, 4, 0, Math.PI * 2);
      context.fill();
    }

    function loop(timestamp: number) {
      if (!isAnimated || !inView) {
        render(5.8);
        return;
      }

      if (lastTime > 0) {
        const delta = Math.min(0.05, Math.max(0, (timestamp - lastTime) / 1000));
        elapsed += delta;
      }
      lastTime = timestamp;

      render(elapsed);
      animationFrameId = window.requestAnimationFrame(loop);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && isAnimated) {
          lastTime = 0;
          animationFrameId = window.requestAnimationFrame(loop);
        } else {
          if (animationFrameId) window.cancelAnimationFrame(animationFrameId);
          render(5.8);
        }
      },
      { threshold: 0.01 }
    );

    observer.observe(container);
    render(5.8);

    if (isAnimated) {
      animationFrameId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (animationFrameId) window.cancelAnimationFrame(animationFrameId);
      observer.disconnect();
    };
  }, [angleMode, isAnimated, placement, settings.primaryColor, settings.secondaryColor, palette]);

  return (
    <div ref={containerRef} className={styles.virtuosoCanvasContainer}>
      <canvas ref={canvasRef} />
    </div>
  );
}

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
  const isAnimated = settings.animated !== false;
  const style = {
    "--shape-primary-local": settings.primaryColor,
    "--shape-secondary-local": settings.secondaryColor,
    "--shape-theme-primary-local": palette?.accent ?? "var(--accent)",
    "--shape-theme-secondary-local": palette?.accentAlt ?? "var(--accent-alt)",
    "--shape-theme-foreground-local": palette?.foreground ?? "var(--foreground)",
    "--shape-opacity-local": String(settings.intensity / 100)
  } as CSSProperties;

  if (settings.preset === "virtuoso") {
    return (
      <div
        className={rootClassName}
        data-shape-placement={placement}
        data-shape-preset="virtuoso"
        data-animated={isAnimated ? "true" : "false"}
        style={style}
        aria-hidden="true"
      >
        <VirtuosoBurstCanvas
          isAnimated={isAnimated}
          palette={palette}
          placement={placement}
          settings={settings}
        />
      </div>
    );
  }

  return (
    <div
      className={rootClassName}
      data-shape-placement={placement}
      data-shape-preset={settings.preset}
      data-animated={isAnimated ? "true" : "false"}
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

        {settings.preset === "polyphony" ? (
          <g className={styles.polyphony}>
            <circle
              className={styles.polyphonyBloom}
              cx="1280"
              cy="340"
              r="620"
              fill={`url(#${gradientId}-radial)`}
              filter={`url(#${gradientId}-blur)`}
            />
            <g className={styles.polyphonyRings}>
              {polyphonyRings.map((ring, index) => (
                <circle
                  key={`pring-${index}`}
                  cx="1280"
                  cy="340"
                  r={ring.radius}
                  stroke={ring.color}
                  strokeWidth={ring.width}
                  opacity={ring.opacity}
                />
              ))}
            </g>
            <g className={styles.polyphonyCurves} data-shape-dominant="true">
              {polyphonyCurves.map((d, index) => (
                <path
                  key={`pcurve-${index}`}
                  d={d}
                  stroke={index === 0 ? `url(#${gradientId})` : `url(#${gradientId}-reverse)`}
                  strokeWidth={index === 0 ? 3.5 : 2}
                  opacity="0.8"
                />
              ))}
            </g>
          </g>
        ) : null}

        {settings.preset === "tremolo" ? (
          <g className={styles.tremolo}>
            <ellipse
              className={styles.tremoloBloom}
              cx="800"
              cy="540"
              rx="760"
              ry="240"
              fill={`url(#${gradientId}-radial)`}
              filter={`url(#${gradientId}-blur)`}
            />
            <g className={styles.tremoloGuideRails}>
              {tremoloGuideRails.map((rail, index) => (
                <line
                  key={`trail-${index}`}
                  x1={rail.x1}
                  y1={rail.y1}
                  x2={rail.x2}
                  y2={rail.y2}
                  stroke={rail.color}
                  strokeWidth="1.2"
                  opacity={rail.opacity}
                />
              ))}
            </g>
            <g className={styles.tremoloRibbons} data-shape-dominant="true">
              {tremoloRibbons.map((ribbon, index) => (
                <path
                  key={`tribbon-${index}`}
                  d={ribbon.d}
                  stroke={ribbon.color}
                  strokeWidth={ribbon.width}
                  opacity={ribbon.opacity}
                />
              ))}
            </g>
          </g>
        ) : null}
      </svg>
    </div>
  );
}
