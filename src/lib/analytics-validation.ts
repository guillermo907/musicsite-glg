import type {
  AnalyticsEvent,
  AnalyticsEventType,
  AnalyticsPage,
  AnalyticsSection,
} from "./analytics";

const pages = new Set<AnalyticsPage>([
  "home",
  "events",
  "gallery",
  "services",
]);
const eventTypes = new Set<AnalyticsEventType>([
  "pageView",
  "videoPlay",
  "sectionView",
  "timeSpent",
]);
const sections = new Set<AnalyticsSection>([
  "hero",
  "services",
  "gallery",
  "events",
  "bio",
  "contact",
]);

function optionalString(value: unknown, maxLength: number) {
  return typeof value === "string" && value.length <= maxLength
    ? value
    : undefined;
}

export function parseAnalyticsEvent(value: unknown): AnalyticsEvent | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  const visitorId = optionalString(candidate.visitorId, 128);
  const timestamp = optionalString(candidate.timestamp, 64);
  const page = candidate.page;
  const eventType = candidate.eventType;

  if (
    !visitorId ||
    !timestamp ||
    !Number.isFinite(Date.parse(timestamp)) ||
    typeof page !== "string" ||
    !pages.has(page as AnalyticsPage) ||
    typeof eventType !== "string" ||
    !eventTypes.has(eventType as AnalyticsEventType)
  ) {
    return null;
  }

  const videoId = optionalString(candidate.videoId, 256);
  const email = optionalString(candidate.email, 320);
  const section =
    typeof candidate.section === "string" &&
    sections.has(candidate.section as AnalyticsSection)
      ? (candidate.section as AnalyticsSection)
      : undefined;
  const duration =
    typeof candidate.duration === "number" &&
    Number.isFinite(candidate.duration) &&
    candidate.duration >= 0 &&
    candidate.duration <= 86_400
      ? candidate.duration
      : undefined;

  if (eventType === "videoPlay" && !videoId) return null;
  if ((eventType === "sectionView" || eventType === "timeSpent") && !section) {
    return null;
  }
  if (eventType === "timeSpent" && duration === undefined) return null;

  return {
    visitorId,
    timestamp: new Date(timestamp).toISOString(),
    page: page as AnalyticsPage,
    eventType: eventType as AnalyticsEventType,
    ...(videoId ? { videoId } : {}),
    ...(section ? { section } : {}),
    ...(duration !== undefined ? { duration } : {}),
    ...(email ? { email } : {}),
  };
}
