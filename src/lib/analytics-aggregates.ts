import type {
  AggregatedVisitor,
  AnalyticsEvent,
  AnalyticsPage,
  AnalyticsSection,
} from "./analytics";

export function aggregateVisitors(
  events: AnalyticsEvent[],
): Map<string, AggregatedVisitor> {
  const visitors = new Map<string, AggregatedVisitor>();
  const pageViewsByVisitor = new Map<string, number[]>();

  for (const event of events) {
    let visitor = visitors.get(event.visitorId);

    if (!visitor) {
      visitor = {
        visitorId: event.visitorId,
        firstVisit: event.timestamp,
        lastVisit: event.timestamp,
        sessions: 0,
        email: event.email ?? null,
        pages: [],
        videoPlays: {},
        sectionTime: {
          hero: 0,
          services: 0,
          gallery: 0,
          events: 0,
          bio: 0,
          contact: 0,
        },
        totalTime: 0,
      };
    } else {
      if (Date.parse(event.timestamp) < Date.parse(visitor.firstVisit)) {
        visitor.firstVisit = event.timestamp;
      }
      if (Date.parse(event.timestamp) > Date.parse(visitor.lastVisit)) {
        visitor.lastVisit = event.timestamp;
      }
      if (event.email && !visitor.email) visitor.email = event.email;
    }

    if (
      event.eventType === "pageView" &&
      event.page &&
      !visitor.pages.includes(event.page)
    ) {
      visitor.pages.push(event.page);
    }

    if (event.eventType === "pageView") {
      const pageViews = pageViewsByVisitor.get(event.visitorId) ?? [];
      pageViews.push(Date.parse(event.timestamp));
      pageViewsByVisitor.set(event.visitorId, pageViews);
    }

    if (event.eventType === "videoPlay" && event.videoId) {
      visitor.videoPlays[event.videoId] =
        (visitor.videoPlays[event.videoId] ?? 0) + 1;
    }

    if (event.eventType === "timeSpent" && event.section && event.duration) {
      visitor.sectionTime[event.section] =
        (visitor.sectionTime[event.section] ?? 0) + event.duration;
      visitor.totalTime += event.duration;
    }

    visitors.set(event.visitorId, visitor);
  }

  for (const [visitorId, timestamps] of pageViewsByVisitor) {
    const visitor = visitors.get(visitorId);
    if (!visitor) continue;

    const ordered = timestamps.sort((a, b) => a - b);
    visitor.sessions = ordered.reduce((sessions, timestamp, index) => {
      if (index === 0 || timestamp - ordered[index - 1] > 30 * 60 * 1000) {
        return sessions + 1;
      }
      return sessions;
    }, 0);
  }

  return visitors;
}

export function getVideoStats(
  events: AnalyticsEvent[],
): Record<string, number> {
  const stats: Record<string, number> = {};

  for (const event of events) {
    if (event.eventType === "videoPlay" && event.videoId) {
      stats[event.videoId] = (stats[event.videoId] ?? 0) + 1;
    }
  }

  return stats;
}

export function getSectionStats(
  events: AnalyticsEvent[],
): Record<AnalyticsSection, { total: number; count: number; average: number }> {
  const stats: Record<
    AnalyticsSection,
    { total: number; count: number; average: number }
  > = {
    hero: { total: 0, count: 0, average: 0 },
    services: { total: 0, count: 0, average: 0 },
    gallery: { total: 0, count: 0, average: 0 },
    events: { total: 0, count: 0, average: 0 },
    bio: { total: 0, count: 0, average: 0 },
    contact: { total: 0, count: 0, average: 0 },
  };

  for (const event of events) {
    if (event.eventType === "timeSpent" && event.section && event.duration) {
      stats[event.section].total += event.duration;
      stats[event.section].count += 1;
    }
  }

  for (const section of Object.keys(stats) as AnalyticsSection[]) {
    stats[section].average =
      stats[section].count > 0
        ? stats[section].total / stats[section].count
        : 0;
  }

  return stats;
}

export function getTimelineStats(
  events: AnalyticsEvent[],
  timeZone = "UTC",
): { hour: string; count: number }[] {
  const stats = Array.from({ length: 24 }, (_, hour) => ({
    hour: `${String(hour).padStart(2, "0")}:00`,
    count: 0,
  }));

  for (const event of events) {
    if (event.eventType === "pageView") {
      const hour = getHourInTimeZone(event.timestamp, timeZone);
      stats[hour].count += 1;
    }
  }

  return stats;
}

function getHourInTimeZone(timestamp: string, timeZone: string) {
  try {
    const hourPart = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone,
    })
      .formatToParts(new Date(timestamp))
      .find((part) => part.type === "hour")?.value;
    const hour = Number(hourPart);

    return Number.isInteger(hour) && hour >= 0 && hour <= 23
      ? hour
      : new Date(timestamp).getUTCHours();
  } catch {
    return new Date(timestamp).getUTCHours();
  }
}

export function getPageViewStats(
  events: AnalyticsEvent[],
): Record<AnalyticsPage, number> {
  const stats: Record<AnalyticsPage, number> = {
    home: 0,
    events: 0,
    gallery: 0,
    services: 0,
  };

  for (const event of events) {
    if (event.eventType === "pageView" && event.page in stats) {
      stats[event.page] += 1;
    }
  }

  return stats;
}
