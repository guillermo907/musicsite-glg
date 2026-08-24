"use client";

import { useEffect } from "react";
import {
  clearPendingEvents,
  collectEvent,
  sendPendingEvents,
  type AnalyticsPage,
  type AnalyticsSection,
} from "@/lib/analytics";

type UseAnalyticsOptions = {
  enabled: boolean;
  page: AnalyticsPage;
};

type ObservedSection = {
  ratio: number;
  section: AnalyticsSection;
};

const BATCH_INTERVAL_MS = 2 * 60 * 1000;
const PAGE_VIEW_DEDUPE_MS = 1_500;
const MIN_RECORDED_SECONDS = 0.01;
const ANALYTICS_SECTIONS = new Set<AnalyticsSection>([
  "hero",
  "services",
  "gallery",
  "events",
  "bio",
  "contact",
]);

let runtimeUsers = 0;
let runtimePage: AnalyticsPage | null = null;
let batchInterval: ReturnType<typeof setInterval> | null = null;
let shutdownTimer: ReturnType<typeof setTimeout> | null = null;
let sectionObserver: IntersectionObserver | null = null;
let activeSection: AnalyticsSection | null = null;
let activeSectionStartedAt: number | null = null;
let lastPageView: { page: AnalyticsPage; recordedAt: number } | null = null;
let observedSections = new Map<Element, ObservedSection>();
let accumulatedSeconds = new Map<AnalyticsSection, number>();
let viewedSections = new Set<AnalyticsSection>();
let runtimeEnabled = false;

function clock(): number {
  return typeof performance === "undefined" ? Date.now() : performance.now();
}

function pageIsVisible(): boolean {
  return typeof document === "undefined" || document.visibilityState !== "hidden";
}

function recordPageView(page: AnalyticsPage): void {
  const now = Date.now();

  if (
    lastPageView?.page === page &&
    now - lastPageView.recordedAt < PAGE_VIEW_DEDUPE_MS
  ) {
    return;
  }

  collectEvent({ page, eventType: "pageView" });
  lastPageView = { page, recordedAt: now };
}

function checkpointActiveSection(now = clock(), force = false): void {
  if (
    !runtimePage ||
    !activeSection ||
    activeSectionStartedAt === null ||
    (!force && !pageIsVisible())
  ) {
    return;
  }

  const elapsedSeconds = Math.max(0, (now - activeSectionStartedAt) / 1_000);
  accumulatedSeconds.set(
    activeSection,
    (accumulatedSeconds.get(activeSection) ?? 0) + elapsedSeconds,
  );
  activeSectionStartedAt = now;
}

function queueAccumulatedTime(page = runtimePage): void {
  if (!page) return;

  for (const [section, rawDuration] of accumulatedSeconds) {
    const duration = Math.round(rawDuration * 1_000) / 1_000;
    if (duration < MIN_RECORDED_SECONDS) continue;

    collectEvent({
      page,
      eventType: "timeSpent",
      section,
      duration,
    });
    accumulatedSeconds.set(section, 0);
  }
}

function activateSection(section: AnalyticsSection | null): void {
  const now = clock();
  if (section === activeSection) {
    if (section && activeSectionStartedAt === null && pageIsVisible()) {
      activeSectionStartedAt = now;
    }
    return;
  }

  checkpointActiveSection(now);
  activeSection = section;
  activeSectionStartedAt = section && pageIsVisible() ? now : null;

  if (section && runtimePage && !viewedSections.has(section)) {
    viewedSections.add(section);
    collectEvent({
      page: runtimePage,
      eventType: "sectionView",
      section,
    });
  }
}

function chooseVisibleSection(): void {
  let nextSection: AnalyticsSection | null = null;
  let highestRatio = 0;

  for (const { ratio, section } of observedSections.values()) {
    if (ratio > highestRatio) {
      highestRatio = ratio;
      nextSection = section;
    }
  }

  activateSection(nextSection);
}

function visibleRatio(element: Element): number {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return 0;

  const visibleWidth = Math.max(
    0,
    Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0),
  );
  const visibleHeight = Math.max(
    0,
    Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0),
  );

  return (visibleWidth * visibleHeight) / (rect.width * rect.height);
}

function stopSectionTracking(queueTime: boolean): void {
  checkpointActiveSection();
  if (queueTime) queueAccumulatedTime();
  sectionObserver?.disconnect();
  sectionObserver = null;
  observedSections = new Map();
  accumulatedSeconds = new Map();
  viewedSections = new Set();
  activeSection = null;
  activeSectionStartedAt = null;
}

function startSectionTracking(page: AnalyticsPage): void {
  if (runtimePage === page && (sectionObserver || activeSection)) return;

  const previousPage = runtimePage;
  if (previousPage) {
    checkpointActiveSection();
    queueAccumulatedTime(previousPage);
  }
  stopSectionTracking(false);
  runtimePage = page;

  for (const element of document.querySelectorAll("[data-analytics-section]")) {
    const value = element.getAttribute("data-analytics-section");
    if (!value || !ANALYTICS_SECTIONS.has(value as AnalyticsSection)) continue;

    observedSections.set(element, {
      ratio: visibleRatio(element),
      section: value as AnalyticsSection,
    });
  }

  if (observedSections.size === 0) {
    const main = document.querySelector("main");
    if (main) {
      observedSections.set(main, {
        ratio: visibleRatio(main),
        section: "hero",
      });
    }
  }

  chooseVisibleSection();

  if (!("IntersectionObserver" in window)) {
    if (!activeSection) activateSection("hero");
    return;
  }

  sectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const observed = observedSections.get(entry.target);
        if (!observed) continue;
        observed.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
      }
      chooseVisibleSection();
    },
    { threshold: [0, 0.15, 0.3, 0.5, 0.75, 1] },
  );

  for (const element of observedSections.keys()) {
    sectionObserver.observe(element);
  }
}

function flushAnalytics(forceCheckpoint = false): void {
  if (!runtimeEnabled) return;
  checkpointActiveSection(clock(), forceCheckpoint);
  queueAccumulatedTime();
  void sendPendingEvents();
}

function handleVisibilityChange(): void {
  if (document.visibilityState === "hidden") {
    // The event fires after visibilityState becomes hidden, so force one final
    // checkpoint to retain the visible interval that just ended.
    flushAnalytics(true);
    activeSectionStartedAt = null;
  } else if (activeSection && activeSectionStartedAt === null) {
    activeSectionStartedAt = clock();
  }
}

function handlePageExit(): void {
  flushAnalytics(true);
  activeSectionStartedAt = null;
}

function startRuntime(page: AnalyticsPage): void {
  runtimeEnabled = true;
  if (shutdownTimer) {
    clearTimeout(shutdownTimer);
    shutdownTimer = null;
  }

  runtimeUsers += 1;
  if (runtimePage !== page) recordPageView(page);
  startSectionTracking(page);

  if (batchInterval) return;

  batchInterval = setInterval(flushAnalytics, BATCH_INTERVAL_MS);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pagehide", handlePageExit);
  window.addEventListener("beforeunload", handlePageExit);

  // Retry events retained after an offline or failed request as soon as the
  // visitor returns, rather than waiting another two minutes.
  void sendPendingEvents();
}

function stopRuntime(): void {
  runtimeUsers = Math.max(0, runtimeUsers - 1);
  if (runtimeUsers > 0 || shutdownTimer) return;

  // React Strict Mode immediately tears effects down and starts them again in
  // development. A deferred shutdown lets that cycle reuse the same runtime.
  shutdownTimer = setTimeout(() => {
    shutdownTimer = null;
    if (runtimeUsers > 0) return;

    if (!runtimeEnabled) {
      stopSectionTracking(false);
      runtimePage = null;
      return;
    }

    flushAnalytics();
    stopSectionTracking(false);
    runtimePage = null;

    if (batchInterval) clearInterval(batchInterval);
    batchInterval = null;
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("pagehide", handlePageExit);
    window.removeEventListener("beforeunload", handlePageExit);
  }, 0);
}

function disableRuntime(): void {
  runtimeEnabled = false;
  runtimeUsers = 0;

  if (shutdownTimer) clearTimeout(shutdownTimer);
  shutdownTimer = null;
  if (batchInterval) clearInterval(batchInterval);
  batchInterval = null;

  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("pagehide", handlePageExit);
  window.removeEventListener("beforeunload", handlePageExit);
  stopSectionTracking(false);
  runtimePage = null;
  clearPendingEvents();
}

export function useAnalytics({ enabled, page }: UseAnalyticsOptions) {
  useEffect(() => {
    if (!enabled) {
      disableRuntime();
      return;
    }

    startRuntime(page);
    return stopRuntime;
  }, [enabled, page]);

  const trackVideoPlay = (videoId: string) => {
    if (!enabled) return;
    collectEvent({ page, eventType: "videoPlay", videoId });
  };

  const trackSectionView = (section: AnalyticsSection) => {
    if (!enabled) return;
    collectEvent({ page, eventType: "sectionView", section });
  };

  const trackTimeSpent = (section: AnalyticsSection, duration: number) => {
    if (!enabled) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    collectEvent({ page, eventType: "timeSpent", section, duration });
  };

  const trackEmail = (email: string) => {
    if (!enabled) return;
    collectEvent({ page, eventType: "pageView", email });
  };

  return { trackVideoPlay, trackSectionView, trackTimeSpent, trackEmail };
}
