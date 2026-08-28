import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  aggregateVisitors,
  getPageViewStats,
  getSectionStats,
  getTimelineStats,
  getVideoStats,
} from "../src/lib/analytics-aggregates";
import { parseAnalyticsEvent } from "../src/lib/analytics-validation";
import {
  collectEvent,
  getPendingEvents,
  sendPendingEvents,
  type AnalyticsEvent,
} from "../src/lib/analytics";
import { normalizeSiteContent } from "../src/lib/content";
import {
  readLocalAnalyticsJson,
  writeLocalAnalyticsJson,
} from "../src/lib/analytics-local-storage";

const events: AnalyticsEvent[] = [
  {
    visitorId: "visitor-1",
    timestamp: "2026-08-20T10:00:00.000Z",
    page: "home",
    eventType: "pageView",
  },
  {
    visitorId: "visitor-1",
    timestamp: "2026-08-20T10:01:00.000Z",
    page: "home",
    eventType: "videoPlay",
    videoId: "demo-video",
  },
  {
    visitorId: "visitor-1",
    timestamp: "2026-08-20T10:02:00.000Z",
    page: "home",
    eventType: "timeSpent",
    section: "hero",
    duration: 30,
  },
];

test("analytics event validation rejects malformed dimensions", () => {
  assert.deepEqual(parseAnalyticsEvent(events[0]), events[0]);
  assert.equal(
    parseAnalyticsEvent({ ...events[0], page: "private-admin-page" }),
    null,
  );
  assert.equal(
    parseAnalyticsEvent({ ...events[2], section: "unknown-section" }),
    null,
  );
  assert.equal(
    parseAnalyticsEvent({ ...events[2], duration: Number.POSITIVE_INFINITY }),
    null,
  );
});

test("analytics tracking defaults on for legacy content and preserves an explicit opt-out", () => {
  assert.equal(normalizeSiteContent({}).analytics.trackingEnabled, true);
  assert.equal(
    normalizeSiteContent({ analytics: { trackingEnabled: false } }).analytics
      .trackingEnabled,
    false,
  );
});

test("analytics aggregations produce dashboard metrics", () => {
  const visitors = aggregateVisitors(events);

  assert.equal(visitors.size, 1);
  assert.equal(visitors.get("visitor-1")?.totalTime, 30);
  assert.deepEqual(getPageViewStats(events), {
    home: 1,
    events: 0,
    gallery: 0,
    services: 0,
  });
  assert.deepEqual(getVideoStats(events), { "demo-video": 1 });
  assert.equal(getSectionStats(events).hero.average, 30);
  assert.deepEqual(getTimelineStats(events)[10], {
    hour: "10:00",
    count: 1,
  });
  assert.deepEqual(getTimelineStats(events, "America/Mexico_City")[4], {
    hour: "04:00",
    count: 1,
  });
  assert.equal(visitors.get("visitor-1")?.sessions, 1);
});

test("local analytics storage treats a missing store as empty and persists JSON", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "gl-analytics-"));

  try {
    assert.equal(
      await readLocalAnalyticsJson(directory, "analytics/events-2026-08-22.json"),
      null,
    );

    await writeLocalAnalyticsJson(
      directory,
      "analytics/events-2026-08-22.json",
      events,
    );

    const stored = await readLocalAnalyticsJson(
      directory,
      "analytics/events-2026-08-22.json",
    );
    assert.deepEqual(stored?.data, events);
    assert.match(stored?.etag ?? "", /^[a-f0-9]{64}$/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("local analytics storage refuses paths outside its data directory", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "gl-analytics-"));

  try {
    await assert.rejects(
      readLocalAnalyticsJson(directory, "../events.json"),
      /must stay inside the local data directory/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("analytics dashboard reads through the authenticated server API", async () => {
  const [
    dashboard,
    dataRoute,
    storage,
    admin,
    adminStyles,
    analyticsStyles,
    analyticsHook,
    homePage,
    eventsPage,
    videoShowcase,
    trackingRoute,
    contentActions,
    hostgatorClient,
    hostgatorApplication,
  ] = await Promise.all([
    readFile("src/components/admin/analytics-dashboard.tsx", "utf8"),
    readFile("src/app/api/analytics/data/route.ts", "utf8"),
    readFile("src/lib/analytics-utils.ts", "utf8"),
    readFile("src/components/admin/admin-dashboard.tsx", "utf8"),
    readFile("src/components/admin/admin-dashboard.module.scss", "utf8"),
    readFile("src/components/admin/analytics-dashboard.module.scss", "utf8"),
    readFile("src/hooks/useAnalytics.ts", "utf8"),
    readFile("src/components/home/home-page.tsx", "utf8"),
    readFile("src/components/home/events-page.tsx", "utf8"),
    readFile("src/components/home/video-showcase.tsx", "utf8"),
    readFile("src/app/api/analytics/track/route.ts", "utf8"),
    readFile("src/app/actions/site-content.ts", "utf8"),
    readFile("src/lib/hostgator-api.ts", "utf8"),
    readFile("hostgator/api/src/Application.php", "utf8"),
  ]);

  assert.match(dashboard, /loadAdminAnalytics\(/);
  assert.match(hostgatorClient, /`\/admin\/analytics\?\$\{query\}`/);
  assert.match(hostgatorApplication, /\/api\/admin\/analytics/);
  assert.doesNotMatch(dashboard, /from "@\/lib\/analytics-utils"/);
  assert.match(dataRoute, /await requireAdmin\(\)/);
  assert.match(dataRoute, /getVisitorEmails\(\)/);
  assert.match(dashboard, /getTimelineStats\(events, timeZone\)/);
  assert.match(dashboard, /Your time/);
  assert.match(dashboard, /localDayBoundary/);
  assert.doesNotMatch(dashboard, /Page views by hour \(UTC\)/);
  assert.match(dashboard, /payload\.visitorEmails/);
  assert.match(dataRoute, /Cache-Control.*no-store/);
  assert.match(storage, /get\(pathname, \{ access: "public" \}\)/);
  assert.match(storage, /usesVercelBlobStorage/);
  assert.match(storage, /readLocalAnalyticsJson/);
  assert.doesNotMatch(storage, /blob\.vercelusercontent\.com/);
  assert.match(admin, /data-testid="admin-use-site-theme"/);
  assert.match(admin, /gl-admin-use-site-theme/);
  assert.match(adminStyles, /data-use-site-theme="true"/);
  assert.match(adminStyles, /--admin-accent: var\(--accent\)/);
  assert.match(adminStyles, /--admin-border-width: var\(--theme-admin-border-width, 1px\)/);
  assert.match(adminStyles, /--admin-border-radius: var\(--theme-border-radius, 22px\)/);
  assert.match(adminStyles, /border-width: var\(--admin-border-width\)/);
  assert.match(analyticsStyles, /border-radius: var\(--admin-border-radius, 22px\)/);
  assert.match(analyticsHook, /IntersectionObserver/);
  assert.match(analyticsHook, /visibilitychange/);
  assert.match(analyticsHook, /pagehide/);
  assert.match(analyticsHook, /beforeunload/);
  assert.match(analyticsHook, /BATCH_INTERVAL_MS = 2 \* 60 \* 1000/);
  assert.match(analyticsHook, /eventType: "timeSpent"/);
  assert.match(analyticsHook, /querySelectorAll\("\[data-analytics-section\]"\)/);
  assert.match(analyticsHook, /flushAnalytics\(true\)/);
  assert.match(homePage, /enabled: content\.analytics\.trackingEnabled/);
  assert.match(eventsPage, /enabled: content\.analytics\.trackingEnabled/);
  assert.doesNotMatch(videoShowcase, /useAnalytics/);
  assert.match(homePage, /data-analytics-section="gallery"/);
  assert.match(eventsPage, /data-analytics-section="contact"/);
  assert.match(videoShowcase, /data-analytics-section="events"/);
  assert.match(admin, /analyticsTrackingEnabled/);
  assert.match(dashboard, /data-testid="analytics-tracking-toggle"/);
  assert.match(dashboard, /setAdminAnalyticsTracking/);
  assert.match(analyticsHook, /if \(!enabled\)/);
  assert.match(analyticsHook, /clearPendingEvents\(\)/);
  assert.match(trackingRoute, /if \(!content\.analytics\.trackingEnabled\)/);
  assert.match(trackingRoute, /disabled: true/);
  assert.match(contentActions, /setAnalyticsTrackingAction/);
  assert.match(contentActions, /await requireAdmin\(\)/);
});

test("analytics sending preserves events collected during an in-flight request", async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage",
  );
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");
  const values = new Map<string, string>([
    ["gl-visitor-fingerprint", "fp_test"],
  ]);
  const storage = {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    removeItem: (key: string) => void values.delete(key),
    setItem: (key: string, value: string) => void values.set(key, value),
  } satisfies Storage;

  let finishRequest: ((response: Response) => void) | undefined;
  const response = new Promise<Response>((resolve) => {
    finishRequest = resolve;
  });

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: () => response,
  });

  try {
    collectEvent({ page: "home", eventType: "pageView" });
    const sending = sendPendingEvents();
    collectEvent({
      page: "home",
      eventType: "videoPlay",
      videoId: "late-event",
    });
    finishRequest?.({ ok: true } as Response);

    assert.equal(await sending, true);
    assert.equal(getPendingEvents().length, 1);
    assert.equal(getPendingEvents()[0]?.videoId, "late-event");
  } finally {
    if (originalStorage) {
      Object.defineProperty(globalThis, "localStorage", originalStorage);
    } else {
      Reflect.deleteProperty(globalThis, "localStorage");
    }
    if (originalFetch) {
      Object.defineProperty(globalThis, "fetch", originalFetch);
    } else {
      Reflect.deleteProperty(globalThis, "fetch");
    }
  }
});
