import type { SiteContent } from "./types";

export type RuntimeContentState =
  | { status: "pending"; content: null }
  | { status: "saved" | "fallback"; content: SiteContent };

export function createPendingRuntimeContentState(): RuntimeContentState {
  return { status: "pending", content: null };
}

export function resolveSavedRuntimeContentState(
  content: SiteContent,
): RuntimeContentState {
  return { status: "saved", content };
}

export function resolveFallbackRuntimeContentState(
  content: SiteContent,
): RuntimeContentState {
  return {
    status: "fallback",
    content: {
      ...content,
      analytics: { trackingEnabled: false },
    },
  };
}
