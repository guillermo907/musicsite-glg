export type AnalyticsEventType =
  | "pageView"
  | "videoPlay"
  | "sectionView"
  | "timeSpent";

export type AnalyticsPage = "home" | "events" | "gallery" | "services";

export type AnalyticsSection =
  | "hero"
  | "services"
  | "gallery"
  | "events"
  | "bio"
  | "contact";

export type AnalyticsEvent = {
  visitorId: string;
  timestamp: string;
  page: AnalyticsPage;
  eventType: AnalyticsEventType;
  videoId?: string;
  section?: AnalyticsSection;
  duration?: number;
  email?: string;
};

export type AggregatedVisitor = {
  visitorId: string;
  firstVisit: string;
  lastVisit: string;
  sessions: number;
  email: string | null;
  pages: AnalyticsPage[];
  videoPlays: Record<string, number>;
  sectionTime: Record<AnalyticsSection, number>;
  totalTime: number;
};

const FINGERPRINT_KEY = "gl-visitor-fingerprint";
const PENDING_EVENTS_KEY = "gl-pending-events";
const LAST_SEND_KEY = "gl-last-send";
const MAX_EVENTS_PER_REQUEST = 100;
const ANALYTICS_ENDPOINT = `${(
  process.env.NEXT_PUBLIC_HOSTGATOR_API_BASE ??
  process.env.NEXT_PUBLIC_HOSTGATOR_API_BASE_URL ??
  "/api"
).replace(/\/$/, "")}/analytics/track`;

let sendInFlight: Promise<boolean> | null = null;

export function generateFingerprint(): string {
  try {
    const stored = localStorage.getItem(FINGERPRINT_KEY);
    if (stored) return stored;

    const components = [
      navigator.userAgent,
      navigator.language,
      new Date().getTimezoneOffset(),
      window.screen.width,
      window.screen.height,
      window.screen.colorDepth,
      navigator.hardwareConcurrency || "unknown",
    ].join("|");

    const hash = simpleHash(components);
    localStorage.setItem(FINGERPRINT_KEY, hash);
    return hash;
  } catch {
    return `anon-${Date.now()}`;
  }
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return `fp_${Math.abs(hash).toString(36)}`;
}

export function collectEvent(
  event: Omit<AnalyticsEvent, "visitorId" | "timestamp">,
): void {
  try {
    const pending = getPendingEvents();
    const newEvent: AnalyticsEvent = {
      ...event,
      visitorId: generateFingerprint(),
      timestamp: new Date().toISOString(),
    };
    pending.push(newEvent);
    localStorage.setItem(PENDING_EVENTS_KEY, JSON.stringify(pending));
  } catch (error) {
    console.error("[Analytics] Failed to collect event:", error);
  }
}

export function getPendingEvents(): AnalyticsEvent[] {
  try {
    const stored = localStorage.getItem(PENDING_EVENTS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export function clearPendingEvents(): void {
  try {
    localStorage.removeItem(PENDING_EVENTS_KEY);
  } catch {
    // Silent fail
  }
}

function eventKey(event: AnalyticsEvent): string {
  return JSON.stringify(event);
}

function removeSentEvents(sentEvents: AnalyticsEvent[]): void {
  try {
    const remainingCounts = new Map<string, number>();

    for (const event of sentEvents) {
      const key = eventKey(event);
      remainingCounts.set(key, (remainingCounts.get(key) ?? 0) + 1);
    }

    const remaining = getPendingEvents().filter((event) => {
      const key = eventKey(event);
      const count = remainingCounts.get(key) ?? 0;

      if (count === 0) return true;
      remainingCounts.set(key, count - 1);
      return false;
    });

    if (remaining.length === 0) {
      localStorage.removeItem(PENDING_EVENTS_KEY);
    } else {
      localStorage.setItem(PENDING_EVENTS_KEY, JSON.stringify(remaining));
    }
  } catch (error) {
    console.error("[Analytics] Failed to update the pending event queue:", error);
  }
}

async function postPendingEvents(): Promise<boolean> {
  try {
    const events = getPendingEvents().slice(0, MAX_EVENTS_PER_REQUEST);
    if (events.length === 0) {
      return true;
    }

    const response = await fetch(ANALYTICS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events }),
      keepalive: true,
    });

    if (response.ok) {
      // Only remove the acknowledged snapshot. Events collected while this
      // request was in flight must remain queued for the next batch.
      removeSentEvents(events);
      localStorage.setItem(LAST_SEND_KEY, new Date().toISOString());
      return true;
    }
    return false;
  } catch (error) {
    console.error("[Analytics] Failed to send events:", error);
    return false;
  }
}

export function sendPendingEvents(): Promise<boolean> {
  if (sendInFlight) return sendInFlight;

  const request = postPendingEvents();
  sendInFlight = request;
  void request.finally(() => {
    if (sendInFlight === request) sendInFlight = null;
  });

  return request;
}

export function shouldSendEvents(): boolean {
  try {
    const lastSend = localStorage.getItem(LAST_SEND_KEY);
    if (!lastSend) return true;

    const elapsed = Date.now() - new Date(lastSend).getTime();
    return elapsed > 2 * 60 * 1000; // 2 minutes
  } catch {
    return true;
  }
}
