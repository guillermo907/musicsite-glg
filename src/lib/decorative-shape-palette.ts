import {
  DEFAULT_DECORATIVE_SHAPES,
  normalizeHex
} from "./theme-contrast";
import type { DecorativeShapeSettings } from "./types";

export type DecorativeShapeThemePalette = {
  accent: string;
  accentAlt: string;
  foreground: string;
};

export type ResolvedDecorativeShapePalette = readonly string[];

/**
 * Produces the only palette used by decorative-shape renderers.
 * normalizeHex deliberately reduces every entry to a concrete #rrggbb value,
 * so Canvas never receives unresolved CSS custom-property expressions.
 */
export function buildDecorativeShapePalette(
  settings: Pick<
    DecorativeShapeSettings,
    "primaryColor" | "secondaryColor" | "useThemePalette"
  >,
  activeTheme?: DecorativeShapeThemePalette
): ResolvedDecorativeShapePalette {
  const primary = normalizeHex(
    settings.primaryColor,
    DEFAULT_DECORATIVE_SHAPES.primaryColor
  );
  const secondary = normalizeHex(
    settings.secondaryColor,
    DEFAULT_DECORATIVE_SHAPES.secondaryColor
  );

  if (settings.useThemePalette === false) {
    return [primary, secondary];
  }

  return [
    primary,
    secondary,
    normalizeHex(activeTheme?.accent, primary),
    normalizeHex(activeTheme?.accentAlt, secondary),
    normalizeHex(activeTheme?.foreground, primary)
  ];
}

export function isResolvedCanvasColor(value: string) {
  return /^#[\da-f]{6}$/i.test(value);
}

export function withCanvasAlpha(color: string, alpha: string) {
  const resolved = normalizeHex(color, DEFAULT_DECORATIVE_SHAPES.primaryColor);
  const safeAlpha = /^[\da-f]{2}$/i.test(alpha) ? alpha.toLowerCase() : "ff";
  return `${resolved}${safeAlpha}`;
}

type VirtuosoRayContext = Pick<
  CanvasRenderingContext2D,
  | "arc"
  | "beginPath"
  | "fill"
  | "fillStyle"
  | "globalAlpha"
  | "lineTo"
  | "lineWidth"
  | "moveTo"
  | "stroke"
  | "strokeStyle"
>;

export type VirtuosoRayPaint = {
  color: string;
  endpointRadius: number;
  ex: number;
  ey: number;
  lineWidth: number;
  opacity: number;
  sx: number;
  sy: number;
};

/** The production ray painter is exported so tests exercise actual Canvas assignments. */
export function paintVirtuosoRay(
  context: VirtuosoRayContext,
  ray: VirtuosoRayPaint
) {
  const color = normalizeHex(
    ray.color,
    DEFAULT_DECORATIVE_SHAPES.primaryColor
  );

  context.globalAlpha = ray.opacity;
  context.strokeStyle = color;
  context.lineWidth = ray.lineWidth;
  context.beginPath();
  context.moveTo(ray.sx, ray.sy);
  context.lineTo(ray.ex, ray.ey);
  context.stroke();

  context.globalAlpha = Math.min(0.96, ray.opacity + 0.18);
  context.fillStyle = color;
  context.beginPath();
  context.arc(ray.ex, ray.ey, ray.endpointRadius, 0, Math.PI * 2);
  context.fill();

  return color;
}
