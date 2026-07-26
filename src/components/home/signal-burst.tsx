"use client";

import { useEffect, useRef } from "react";
import styles from "./signal-burst.module.scss";

type SignalBurstProps = {
  locale: "en" | "es";
};

type Rgb = {
  r: number;
  g: number;
  b: number;
};

type SignalPalette = {
  bridge: string;
  cool: string;
  core: string;
  field: string;
  hot: string;
  lineSoft: string;
  peak: string;
  isLight: boolean;
};

type Ray = {
  angleAmplitude: number;
  angularFrequency: number;
  baseAngle: number;
  baseLength: number;
  colorRole: number;
  endpointRadius: number;
  lineWidth: number;
  opacity: number;
  phase: number;
  phaseSecondary: number;
  radialAmplitude: number;
  radialFrequency: number;
  sourceX: number;
  sourceY: number;
};

type RenderState = {
  atmosphere: HTMLCanvasElement;
  core: HTMLCanvasElement;
  dpr: number;
  elapsed: number;
  height: number;
  inView: boolean;
  isPageVisible: boolean;
  isStatic: boolean;
  lastTime: number;
  palette: SignalPalette;
  rafId: number;
  rays: Ray[];
  width: number;
};

const THEME_CHANGE_EVENT = "auto-gdl-theme-change";
const STATIC_FRAME_TIME = 5.8;
const MOBILE_BREAKPOINT = 640;
const FULL_FAN_MIN = -170;
const FULL_FAN_MAX = -10;
const MOBILE_FAN_MIN = -158;
const MOBILE_FAN_MAX = -12;

const copy = {
  es: {
    eyebrow: "PULSO / 04",
    heading: "Una nota. Cientos de direcciones.",
    supporting:
      "Escenario, estudio o ceremonia: la energía empieza en un punto y transforma el espacio."
  },
  en: {
    eyebrow: "PULSE / 04",
    heading: "One note. Hundreds of directions.",
    supporting:
      "Stage, studio, or ceremony: the energy begins at one point and transforms the room."
  }
} as const;

const fallbackPalette: SignalPalette = {
  bridge: "#9e67ad",
  cool: "#69c7bb",
  core: "#d88974",
  field: "#120f0d",
  hot: "#df8c67",
  lineSoft: "#b7aaa0",
  peak: "#fffaf0",
  isLight: false
};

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

function clampChannel(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseCssColor(value: string, fallback: Rgb): Rgb {
  const color = value.trim();
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];

  if (hex) {
    const normalized =
      hex.length === 3
        ? hex
            .split("")
            .map((character) => `${character}${character}`)
            .join("")
        : hex;
    const integer = Number.parseInt(normalized, 16);

    return {
      r: (integer >> 16) & 255,
      g: (integer >> 8) & 255,
      b: integer & 255
    };
  }

  const rgb = color.match(
    /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)(?:\s*[,/]\s*[0-9.]+)?\s*\)$/i
  );

  if (!rgb) {
    return fallback;
  }

  return {
    r: clampChannel(Number(rgb[1])),
    g: clampChannel(Number(rgb[2])),
    b: clampChannel(Number(rgb[3]))
  };
}

function colorString(color: Rgb) {
  return `rgb(${clampChannel(color.r)}, ${clampChannel(color.g)}, ${clampChannel(color.b)})`;
}

function rgbaString(color: Rgb, alpha: number) {
  return `rgba(${clampChannel(color.r)}, ${clampChannel(color.g)}, ${clampChannel(color.b)}, ${alpha})`;
}

function mixColor(from: Rgb, to: Rgb, amount: number): Rgb {
  return {
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount
  };
}

function linearChannel(value: number) {
  const normalized = value / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

function relativeLuminance(color: Rgb) {
  return (
    linearChannel(color.r) * 0.2126 +
    linearChannel(color.g) * 0.7152 +
    linearChannel(color.b) * 0.0722
  );
}

function contrastRatio(first: Rgb, second: Rgb) {
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

function ensureSeparation(color: Rgb, field: Rgb, foreground: Rgb, minimum = 3) {
  let adjusted = color;

  for (let step = 0; step < 18 && contrastRatio(adjusted, field) < minimum; step += 1) {
    adjusted = mixColor(adjusted, foreground, 0.16);
  }

  return adjusted;
}

function readPalette(element: HTMLElement): SignalPalette {
  const computed = getComputedStyle(element);
  const fallbackField = parseCssColor(fallbackPalette.field, { r: 18, g: 15, b: 13 });
  const fallbackForeground = { r: 255, g: 250, b: 240 };
  const field = parseCssColor(computed.getPropertyValue("--background"), fallbackField);
  const foreground = parseCssColor(
    computed.getPropertyValue("--foreground"),
    fallbackForeground
  );
  const accent = parseCssColor(computed.getPropertyValue("--accent"), foreground);
  const accentAlt = parseCssColor(computed.getPropertyValue("--accent-alt"), foreground);
  const hot = ensureSeparation(mixColor(accent, foreground, 0.08), field, foreground);
  const cool = ensureSeparation(mixColor(accentAlt, foreground, 0.06), field, foreground);
  const peakSource =
    contrastRatio(accent, field) >= contrastRatio(accentAlt, field) ? accent : accentAlt;
  const peak = ensureSeparation(mixColor(peakSource, foreground, 0.28), field, foreground);
  const bridge = ensureSeparation(mixColor(hot, cool, 0.5), field, foreground);
  const core = ensureSeparation(mixColor(hot, foreground, 0.2), field, foreground);
  const lineSoft = ensureSeparation(mixColor(bridge, foreground, 0.34), field, foreground);

  return {
    bridge: colorString(bridge),
    cool: colorString(cool),
    core: colorString(core),
    field: colorString(field),
    hot: colorString(hot),
    lineSoft: colorString(lineSoft),
    peak: colorString(peak),
    isLight: relativeLuminance(field) > 0.45
  };
}

function createLayer() {
  return document.createElement("canvas");
}

function getMotionPreference(width: number, reducedMotion: MediaQueryList, coarsePointer: MediaQueryList) {
  const navigatorWithHints = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  const saveData = navigatorWithHints.connection?.saveData === true;
  const lowPower =
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
    (navigatorWithHints.deviceMemory !== undefined && navigatorWithHints.deviceMemory <= 4);

  return (
    reducedMotion.matches ||
    coarsePointer.matches ||
    saveData ||
    lowPower ||
    width <= MOBILE_BREAKPOINT
  );
}

function buildRays(width: number, height: number, isStatic: boolean) {
  const mobileComposition = width <= MOBILE_BREAKPOINT;
  const targetCount = mobileComposition
    ? 116
    : Math.max(138, Math.min(228, Math.round(width * 0.155)));
  const random = mulberry32(mobileComposition ? 0x715f91 : 0x4f1a9d);
  const rays: Ray[] = [];
  const radius = Math.hypot(width * (mobileComposition ? 0.8 : 0.58), height * 0.94);
  const minAngle = mobileComposition ? MOBILE_FAN_MIN : FULL_FAN_MIN;
  const maxAngle = mobileComposition ? MOBILE_FAN_MAX : FULL_FAN_MAX;

  for (let index = 0; index < targetCount; index += 1) {
    const position = targetCount === 1 ? 0.5 : index / (targetCount - 1);
    const clustered =
      0.5 + Math.sign(position - 0.5) * Math.pow(Math.abs(position - 0.5) * 2, 1.13) * 0.5;
    const angleJitter = (random() - 0.5) * (mobileComposition ? 2.8 : 2.1);
    const lengthBias = Math.pow(random(), 0.72);
    const strongRay = random() > 0.7;
    const colorRoll = random();
    let colorRole = 4;

    if (strongRay) {
      colorRole = colorRoll < 0.32 ? 0 : colorRoll < 0.62 ? 1 : colorRoll < 0.87 ? 2 : 3;
    } else if (colorRoll > 0.84) {
      colorRole = colorRoll > 0.95 ? 3 : 2;
    }

    rays.push({
      angleAmplitude: ((0.5 + random() * 1.5) * Math.PI) / 180,
      angularFrequency: (Math.PI * 2) / (10 + random() * 12),
      baseAngle:
        ((minAngle + clustered * (maxAngle - minAngle) + angleJitter) * Math.PI) / 180,
      baseLength: radius * (0.34 + lengthBias * 0.69),
      colorRole,
      endpointRadius: 1.2 + random() * 1.5,
      lineWidth: 0.6 + random() * 0.8,
      opacity: strongRay ? 0.46 + random() * 0.38 : 0.12 + random() * 0.25,
      phase: random() * Math.PI * 2,
      phaseSecondary: random() * Math.PI * 2,
      radialAmplitude: 0.03 + random() * 0.06,
      radialFrequency: (Math.PI * 2) / (7 + random() * 11),
      sourceX: (random() - 0.5) * (mobileComposition ? 2.4 : 3.2),
      sourceY: (random() - 0.5) * 1.8
    });
  }

  if (isStatic) {
    rays.sort((first, second) => first.baseLength - second.baseLength);
  }

  return rays;
}

function resizeLayer(layer: HTMLCanvasElement, width: number, height: number, dpr: number) {
  layer.width = Math.max(1, Math.round(width * dpr));
  layer.height = Math.max(1, Math.round(height * dpr));
}

function rebuildAtmosphere(state: RenderState) {
  const { atmosphere, core, dpr, height, palette, width } = state;
  resizeLayer(atmosphere, width, height, dpr);
  const atmosphereContext = atmosphere.getContext("2d");

  if (atmosphereContext) {
    const hot = parseCssColor(palette.hot, { r: 216, g: 137, b: 116 });
    const cool = parseCssColor(palette.cool, { r: 105, g: 199, b: 187 });
    atmosphereContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    atmosphereContext.fillStyle = palette.field;
    atmosphereContext.fillRect(0, 0, width, height);

    const leftBloom = atmosphereContext.createRadialGradient(
      width * 0.18,
      height * 0.76,
      0,
      width * 0.18,
      height * 0.76,
      Math.max(width * 0.52, height * 0.58)
    );
    leftBloom.addColorStop(0, rgbaString(cool, palette.isLight ? 0.08 : 0.13));
    leftBloom.addColorStop(0.52, rgbaString(cool, palette.isLight ? 0.035 : 0.055));
    leftBloom.addColorStop(1, rgbaString(cool, 0));
    atmosphereContext.fillStyle = leftBloom;
    atmosphereContext.fillRect(0, 0, width, height);

    const rightBloom = atmosphereContext.createRadialGradient(
      width * 0.78,
      height * 0.58,
      0,
      width * 0.78,
      height * 0.58,
      Math.max(width * 0.48, height * 0.52)
    );
    rightBloom.addColorStop(0, rgbaString(hot, palette.isLight ? 0.075 : 0.12));
    rightBloom.addColorStop(0.6, rgbaString(hot, palette.isLight ? 0.025 : 0.045));
    rightBloom.addColorStop(1, rgbaString(hot, 0));
    atmosphereContext.fillStyle = rightBloom;
    atmosphereContext.fillRect(0, 0, width, height);
  }

  const coreWidth = Math.min(780, Math.max(420, width * 0.56));
  const coreHeight = Math.min(380, Math.max(250, height * 0.72));
  resizeLayer(core, coreWidth, coreHeight, dpr);
  const coreContext = core.getContext("2d");

  if (!coreContext) {
    return;
  }

  const coreColor = parseCssColor(palette.core, { r: 216, g: 137, b: 116 });
  const bridgeColor = parseCssColor(palette.bridge, { r: 158, g: 103, b: 173 });
  const centerX = coreWidth * 0.5;
  const centerY = coreHeight * 0.96;
  const gradient = coreContext.createRadialGradient(
    centerX * dpr,
    centerY * dpr,
    0,
    centerX * dpr,
    centerY * dpr,
    coreWidth * 0.5 * dpr
  );
  gradient.addColorStop(0, rgbaString(coreColor, palette.isLight ? 0.52 : 0.72));
  gradient.addColorStop(0.14, rgbaString(coreColor, palette.isLight ? 0.32 : 0.46));
  gradient.addColorStop(0.42, rgbaString(bridgeColor, palette.isLight ? 0.13 : 0.22));
  gradient.addColorStop(1, rgbaString(bridgeColor, 0));
  coreContext.fillStyle = gradient;
  coreContext.fillRect(0, 0, core.width, core.height);
}

function drawFrame(
  context: CanvasRenderingContext2D,
  state: RenderState,
  time: number
) {
  const { dpr, height, palette, rays, width } = state;
  const mobileComposition = width <= MOBILE_BREAKPOINT;
  const originX = width * (mobileComposition ? 0.34 : 0.5);
  const originY = height * (mobileComposition ? 1.025 : 1.02);
  const globalLean = Math.sin((time / 18.4) * Math.PI * 2) * ((4.2 * Math.PI) / 180);
  const breathe = 0.99 + Math.sin((time / 10.8) * Math.PI * 2) * 0.065;

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  context.drawImage(state.atmosphere, 0, 0, width, height);

  const coreWidth = (state.core.width / dpr) * breathe;
  const coreHeight = (state.core.height / dpr) * breathe;
  context.save();
  context.globalAlpha = palette.isLight ? 0.72 : 0.9;
  context.globalCompositeOperation = palette.isLight ? "source-over" : "screen";
  context.drawImage(
    state.core,
    originX - coreWidth * 0.5,
    originY - coreHeight * 0.96,
    coreWidth,
    coreHeight
  );
  context.restore();

  context.lineCap = "round";

  for (let index = 0; index < rays.length; index += 1) {
    const ray = rays[index];
    const radialWave =
      Math.sin(time * ray.radialFrequency + ray.phase) +
      Math.sin(time * ray.radialFrequency * 0.43 + ray.phaseSecondary) * 0.34;
    const angularWave =
      Math.sin(time * ray.angularFrequency + ray.phaseSecondary) +
      Math.sin(time * ray.angularFrequency * 0.37 + ray.phase) * 0.28;
    const length = ray.baseLength * (1 + radialWave * ray.radialAmplitude);
    const angle = ray.baseAngle + globalLean + angularWave * ray.angleAmplitude;
    const sourceX = originX + ray.sourceX;
    const sourceY = originY + ray.sourceY;
    const endpointX = sourceX + Math.cos(angle) * length;
    const endpointY = sourceY + Math.sin(angle) * length;
    const rayColor =
      ray.colorRole === 0
        ? palette.hot
        : ray.colorRole === 1
          ? palette.cool
          : ray.colorRole === 2
            ? palette.bridge
            : ray.colorRole === 3
              ? palette.peak
              : palette.lineSoft;

    context.globalAlpha = ray.opacity;
    context.strokeStyle = rayColor;
    context.lineWidth = ray.lineWidth;
    context.beginPath();
    context.moveTo(sourceX, sourceY);
    context.lineTo(endpointX, endpointY);
    context.stroke();

    context.globalAlpha = Math.min(0.96, ray.opacity + 0.14);
    context.fillStyle = rayColor;
    context.beginPath();
    context.arc(endpointX, endpointY, ray.endpointRadius, 0, Math.PI * 2);
    context.fill();
  }

  const concentratedCoreWidth = coreWidth * 0.3;
  const concentratedCoreHeight = coreHeight * 0.3;
  context.save();
  context.globalAlpha = palette.isLight ? 0.82 : 0.48;
  context.globalCompositeOperation = palette.isLight ? "source-over" : "screen";
  context.drawImage(
    state.core,
    originX - concentratedCoreWidth * 0.5,
    originY - concentratedCoreHeight * 0.96,
    concentratedCoreWidth,
    concentratedCoreHeight
  );
  context.restore();

  context.globalAlpha = 1;
  context.fillStyle = palette.isLight ? palette.core : palette.peak;
  context.beginPath();
  context.arc(originX, originY - 1.5, mobileComposition ? 3.2 : 4.1, 0, Math.PI * 2);
  context.fill();
}

export function SignalBurst({ locale }: SignalBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const localized = copy[locale];

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;

    if (!canvas || !section) {
      return;
    }

    let context: CanvasRenderingContext2D | null = null;

    try {
      context = canvas.getContext("2d", { alpha: false });
    } catch {
      section.dataset.signalMotion = "fallback";
      section.dataset.signalStatus = "fallback";
      return;
    }

    if (!context) {
      section.dataset.signalMotion = "fallback";
      section.dataset.signalStatus = "fallback";
      return;
    }

    const drawingContext = context;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const state: RenderState = {
      atmosphere: createLayer(),
      core: createLayer(),
      dpr: 1,
      elapsed: 0,
      height: 1,
      inView: false,
      isPageVisible: document.visibilityState === "visible",
      isStatic: true,
      lastTime: 0,
      palette: fallbackPalette,
      rafId: 0,
      rays: [],
      width: 1
    };

    const shouldAnimate = () =>
      !state.isStatic && state.inView && state.isPageVisible && state.width > 1 && state.height > 1;

    const renderStaticFrame = () => {
      drawFrame(drawingContext, state, state.isStatic ? STATIC_FRAME_TIME : state.elapsed);
    };

    const animate = (timestamp: number) => {
      state.rafId = 0;

      if (!shouldAnimate()) {
        state.lastTime = 0;
        return;
      }

      if (state.lastTime > 0) {
        const delta = Math.min(0.05, Math.max(0, (timestamp - state.lastTime) / 1000));
        state.elapsed += delta;
      }

      state.lastTime = timestamp;
      drawFrame(drawingContext, state, state.elapsed);
      state.rafId = window.requestAnimationFrame(animate);
    };

    const requestAnimation = () => {
      if (shouldAnimate() && state.rafId === 0) {
        state.lastTime = 0;
        section.dataset.signalStatus = "running";
        state.rafId = window.requestAnimationFrame(animate);
      }
    };

    const stopAnimation = () => {
      if (state.rafId !== 0) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }

      state.lastTime = 0;
      section.dataset.signalStatus = state.isStatic ? "static" : "paused";
    };

    const updatePalette = () => {
      state.palette = readPalette(section);
      rebuildAtmosphere(state);
      renderStaticFrame();
      requestAnimation();
    };

    const resize = () => {
      const rectangle = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rectangle.width));
      const height = Math.max(1, Math.round(rectangle.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.8);
      const nextStatic = getMotionPreference(width, reducedMotion, coarsePointer);
      const dimensionsChanged =
        width !== state.width || height !== state.height || nextDpr !== state.dpr;
      const modeChanged = nextStatic !== state.isStatic;

      if (!dimensionsChanged && !modeChanged) {
        return;
      }

      state.width = width;
      state.height = height;
      state.dpr = nextDpr;
      state.isStatic = nextStatic;
      section.dataset.signalMotion = nextStatic ? "static" : "animated";
      canvas.width = Math.max(1, Math.round(width * nextDpr));
      canvas.height = Math.max(1, Math.round(height * nextDpr));
      state.rays = buildRays(width, height, nextStatic);
      state.palette = readPalette(section);
      rebuildAtmosphere(state);

      if (nextStatic) {
        stopAnimation();
      } else {
        section.dataset.signalStatus = "paused";
      }

      renderStaticFrame();
      requestAnimation();
    };

    const handleVisibility = () => {
      state.isPageVisible = document.visibilityState === "visible";

      if (state.isPageVisible) {
        renderStaticFrame();
        requestAnimation();
      } else {
        stopAnimation();
      }
    };

    const handleMotionPreference = () => {
      const nextStatic = getMotionPreference(state.width, reducedMotion, coarsePointer);

      if (nextStatic === state.isStatic) {
        return;
      }

      state.isStatic = nextStatic;
      section.dataset.signalMotion = nextStatic ? "static" : "animated";
      state.rays = buildRays(state.width, state.height, nextStatic);

      if (nextStatic) {
        stopAnimation();
      } else {
        section.dataset.signalStatus = "paused";
      }

      renderStaticFrame();
      requestAnimation();
    };

    const resizeObserver = new ResizeObserver(resize);
    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        state.inView = entry.isIntersecting;

        if (state.inView) {
          renderStaticFrame();
          requestAnimation();
        } else {
          stopAnimation();
        }
      },
      { rootMargin: "160px 0px", threshold: 0.01 }
    );
    const themeObserver = new MutationObserver(updatePalette);

    resizeObserver.observe(canvas);
    intersectionObserver.observe(section);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "style"]
    });
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener(THEME_CHANGE_EVENT, updatePalette);
    reducedMotion.addEventListener("change", handleMotionPreference);
    coarsePointer.addEventListener("change", handleMotionPreference);
    resize();

    return () => {
      stopAnimation();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener(THEME_CHANGE_EVENT, updatePalette);
      reducedMotion.removeEventListener("change", handleMotionPreference);
      coarsePointer.removeEventListener("change", handleMotionPreference);
    };
  }, []);

  return (
    <section
      className={styles.signalSection}
      ref={sectionRef}
      aria-labelledby="signal-heading"
    >
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{localized.eyebrow}</p>
        <h2 id="signal-heading">{localized.heading}</h2>
        <p className={styles.supporting}>{localized.supporting}</p>
      </div>
      <div className={styles.canvasField} aria-hidden="true">
        <canvas ref={canvasRef} />
      </div>
    </section>
  );
}
