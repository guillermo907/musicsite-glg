"use client";

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { setAnalyticsTrackingAction } from "@/app/actions/site-content";
import {
  aggregateVisitors,
  getPageViewStats,
  getSectionStats,
  getTimelineStats,
  getVideoStats,
} from "@/lib/analytics-aggregates";
import { parseAnalyticsEvent } from "@/lib/analytics-validation";
import type { AnalyticsEvent, AggregatedVisitor } from "@/lib/analytics";
import styles from "./analytics-dashboard.module.scss";

type DateRange = "today" | "week" | "custom";

type AnalyticsResponse = {
  events: unknown[];
  visitorEmails?: Record<string, string>;
};

const subscribeToTimeZone = () => () => undefined;

type AnalyticsDashboardProps = {
  trackingEnabled: boolean;
  onTrackingEnabledChange: (enabled: boolean) => void;
};

function getBrowserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function AnalyticsDashboard({
  trackingEnabled,
  onTrackingEnabledChange,
}: AnalyticsDashboardProps) {
  const timeZone = useSyncExternalStore(
    subscribeToTimeZone,
    getBrowserTimeZone,
    () => "UTC",
  );
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>("today");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [visitorEmails, setVisitorEmails] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [trackingMessage, setTrackingMessage] = useState("");
  const [trackingError, setTrackingError] = useState("");
  const [savingTracking, startTrackingTransition] = useTransition();

  function updateTracking(enabled: boolean) {
    const previous = trackingEnabled;
    setTrackingMessage("");
    setTrackingError("");
    onTrackingEnabledChange(enabled);

    startTrackingTransition(async () => {
      const result = await setAnalyticsTrackingAction(enabled);

      if (!result.ok) {
        onTrackingEnabledChange(previous);
        setTrackingError(result.message);
        return;
      }

      onTrackingEnabledChange(result.enabled);
      setTrackingMessage(result.message);
    });
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      setError(null);

      const range = getDateRange(dateRange, customStart, customEnd);
      if (!range) {
        setEvents([]);
        setVisitorEmails({});
        setLoading(false);
        return;
      }

      if (range.start > range.end) {
        setEvents([]);
        setVisitorEmails({});
        setError("The start date must be before the end date.");
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const searchParams = new URLSearchParams({
          startDate: range.start.toISOString(),
          endDate: range.end.toISOString(),
        });
        const response = await fetch(`/api/analytics/data?${searchParams}`, {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        const payload: unknown = await response.json();

        if (!response.ok) {
          throw new Error(
            response.status === 401
              ? "Your admin session has expired. Sign in again to view analytics."
              : "Analytics data could not be loaded. Please try again.",
          );
        }

        if (!isAnalyticsResponse(payload)) {
          throw new Error("The analytics response was not valid.");
        }

        const loadedEvents = payload.events
          .map(parseAnalyticsEvent)
          .filter((event): event is AnalyticsEvent => event !== null);

        setEvents(loadedEvents);
        setVisitorEmails(payload.visitorEmails ?? {});
        setLastUpdated(new Date());
      } catch (loadError) {
        if (loadError instanceof DOMException && loadError.name === "AbortError") {
          return;
        }

        console.error("Failed to load analytics:", loadError);
        setEvents([]);
        setVisitorEmails({});
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Analytics data could not be loaded. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadAnalytics();
    return () => controller.abort();
  }, [dateRange, customStart, customEnd, refreshKey]);

  const visitors = useMemo(() => {
    return Array.from(aggregateVisitors(events).values())
      .map((visitor) => ({
        ...visitor,
        email: visitor.email ?? visitorEmails[visitor.visitorId] ?? null,
      }))
      .sort(
        (left, right) =>
          Date.parse(right.lastVisit) - Date.parse(left.lastVisit),
      );
  }, [events, visitorEmails]);

  const videoStats = useMemo(() => getVideoStats(events), [events]);
  const sectionStats = useMemo(() => getSectionStats(events), [events]);
  const pageViewStats = useMemo(() => getPageViewStats(events), [events]);
  const timelineStats = useMemo(
    () => getTimelineStats(events, timeZone),
    [events, timeZone],
  );
  const totalPageViews = events.filter(
    (event) => event.eventType === "pageView",
  ).length;
  const totalVideoPlays = Object.values(videoStats).reduce(
    (total, plays) => total + plays,
    0,
  );
  const totalTime = visitors.reduce(
    (total, visitor) => total + visitor.totalTime,
    0,
  );
  const maxTimelineCount = Math.max(
    1,
    ...timelineStats.map((point) => point.count),
  );

  return (
    <section className={styles.analyticsDashboard} aria-labelledby="analytics-title">
      <div className={styles.statsIntro}>
        <div>
          <span>Visitor analytics</span>
          <h2 id="analytics-title">Analytics & engagement metrics</h2>
          <p>Live records retrieved from the private analytics endpoint.</p>
        </div>
        <div className={styles.refreshStatus}>
          <span className={styles.timeZoneBadge} title={timeZone}>
            Your time · {formatTimeZoneName(timeZone)}
          </span>
          <span>
            {lastUpdated
              ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "Ready to load"}
          </span>
          <button type="button" onClick={() => setRefreshKey((key) => key + 1)}>
            Refresh
          </button>
        </div>
      </div>

      <div
        className={styles.trackingControl}
        data-enabled={trackingEnabled ? "true" : "false"}
      >
        <div>
          <span>Blob tracking system</span>
          <strong>
            {trackingEnabled ? "Tracking active" : "Tracking completely off"}
          </strong>
          <p>
            {trackingEnabled
              ? "New visits and engagement events can be collected and written to analytics storage."
              : "No events are collected or written. Existing historical records are preserved."}
          </p>
          {trackingMessage ? (
            <small className={styles.trackingSuccess} role="status">
              {trackingMessage}
            </small>
          ) : null}
          {trackingError ? (
            <small className={styles.trackingError} role="alert">
              {trackingError}
            </small>
          ) : null}
        </div>
        <label className={styles.trackingToggle}>
          <input
            checked={trackingEnabled}
            data-testid="analytics-tracking-toggle"
            disabled={savingTracking}
            onChange={(event) => updateTracking(event.currentTarget.checked)}
            type="checkbox"
          />
          <span aria-hidden="true" />
          <strong>{savingTracking ? "Saving…" : trackingEnabled ? "On" : "Off"}</strong>
        </label>
      </div>

      <div className={styles.dateRangeSelector} aria-label="Analytics date range">
        <button
          type="button"
          aria-pressed={dateRange === "today"}
          onClick={() => setDateRange("today")}
        >
          Today
        </button>
        <button
          type="button"
          aria-pressed={dateRange === "week"}
          onClick={() => setDateRange("week")}
        >
          Last 7 days
        </button>
        <button
          type="button"
          aria-pressed={dateRange === "custom"}
          onClick={() => setDateRange("custom")}
        >
          Custom
        </button>
        {dateRange === "custom" ? (
          <div className={styles.customDates}>
            <label>
              <span>From</span>
              <input
                type="date"
                value={customStart}
                onChange={(event) => setCustomStart(event.target.value)}
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                value={customEnd}
                onChange={(event) => setCustomEnd(event.target.value)}
              />
            </label>
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className={styles.loadingState} role="status">
          <span aria-hidden="true" />
          Loading analytics records…
        </div>
      ) : error ? (
        <div className={styles.errorState} role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setRefreshKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      ) : dateRange === "custom" && (!customStart || !customEnd) ? (
        <div className={styles.emptyState}>
          <strong>Choose a reporting window.</strong>
          <p>Select a start and end date to load its analytics records.</p>
        </div>
      ) : events.length === 0 ? (
        <div className={styles.emptyState}>
          <strong>No activity in this period yet.</strong>
          <p>New page views and engagement events will appear here automatically.</p>
        </div>
      ) : (
        <>
          <div className={styles.metricsGrid}>
            <MetricCard label="Unique visitors" value={visitors.length} />
            <MetricCard label="Page views" value={totalPageViews} />
            <MetricCard label="Video plays" value={totalVideoPlays} />
            <MetricCard
              label="Avg. visitor time"
              value={formatDuration(
                visitors.length > 0 ? totalTime / visitors.length : 0,
              )}
            />
          </div>

          <div className={styles.timelineCard}>
            <div className={styles.chartHeading}>
              <div>
                <span>Traffic timeline</span>
                <h3>Page views by hour · {formatTimeZoneName(timeZone)}</h3>
              </div>
              <strong>{totalPageViews} total</strong>
            </div>
            <div
              className={styles.timeline}
              aria-label={`Page views by hour in ${timeZone}`}
            >
              {timelineStats.map((point) => (
                <div className={styles.timelinePoint} key={point.hour}>
                  <span
                    className={styles.timelineBar}
                    style={{
                      height: `${Math.max(4, (point.count / maxTimelineCount) * 100)}%`,
                    }}
                    title={`${point.hour}: ${point.count} page views`}
                  />
                  <small>{Number(point.hour.slice(0, 2)) % 3 === 0 ? point.hour : ""}</small>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.chartsContainer}>
            <BreakdownCard
              title="Page views by page"
              rows={Object.entries(pageViewStats).map(([label, value]) => ({
                label,
                value,
              }))}
            />
            <BreakdownCard
              title="Video play breakdown"
              emptyCopy="No video plays in this period."
              rows={Object.entries(videoStats)
                .sort((left, right) => right[1] - left[1])
                .map(([label, value]) => ({ label, value }))}
            />
            <BreakdownCard
              title="Section engagement"
              emptyCopy="No section timing has been recorded yet."
              rows={Object.entries(sectionStats)
                .filter(([, stats]) => stats.count > 0)
                .sort((left, right) => right[1].total - left[1].total)
                .map(([label, stats]) => ({
                  label,
                  value: `${formatDuration(stats.total)} total · ${formatDuration(stats.average)} avg`,
                }))}
            />
          </div>

          <VisitorTable timeZone={timeZone} visitors={visitors} />
        </>
      )}
    </section>
  );
}

function MetricCard({ label, value }: { label: string; value: number | string }) {
  return (
    <article className={styles.metricCard}>
      <span className={styles.label}>{label}</span>
      <strong className={styles.value}>{value}</strong>
    </article>
  );
}

function BreakdownCard({
  emptyCopy = "No records in this period.",
  rows,
  title,
}: {
  emptyCopy?: string;
  rows: { label: string; value: number | string }[];
  title: string;
}) {
  const numericValues = rows
    .map((row) => (typeof row.value === "number" ? row.value : 0))
    .filter((value) => value > 0);
  const maxValue = Math.max(1, ...numericValues);

  return (
    <article className={styles.chartCard}>
      <h3>{title}</h3>
      {rows.length > 0 ? (
        <div className={styles.breakdownList}>
          {rows.map((row) => (
            <div className={styles.breakdownRow} key={row.label}>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
              {typeof row.value === "number" ? (
                <i style={{ width: `${(row.value / maxValue) * 100}%` }} />
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className={styles.cardEmpty}>{emptyCopy}</p>
      )}
    </article>
  );
}

function VisitorTable({
  timeZone,
  visitors,
}: {
  timeZone: string;
  visitors: AggregatedVisitor[];
}) {
  return (
    <div className={styles.visitorTableContainer}>
      <div className={styles.tableHeader}>
        <div>
          <span>Visitor records</span>
          <strong>{visitors.length} identified devices</strong>
        </div>
      </div>
      <div className={styles.tableScroll}>
        <table>
          <thead>
            <tr>
              <th>Visitor ID</th>
              <th>Email</th>
              <th>First visit</th>
              <th>Last visit</th>
              <th>Sessions</th>
              <th>Pages</th>
              <th>Video plays</th>
              <th>Time on site</th>
            </tr>
          </thead>
          <tbody>
            {visitors.map((visitor) => (
              <tr key={visitor.visitorId}>
                <td className={styles.visitorId}>{visitor.visitorId}</td>
                <td className={styles.email}>{visitor.email || "—"}</td>
                <td>{formatTimestamp(visitor.firstVisit, timeZone)}</td>
                <td>{formatTimestamp(visitor.lastVisit, timeZone)}</td>
                <td>{visitor.sessions}</td>
                <td>
                  <div className={styles.pages}>
                    {visitor.pages.map((page) => (
                      <span key={page} className={styles.pageBadge}>
                        {page}
                      </span>
                    ))}
                  </div>
                </td>
                <td>
                  {Object.values(visitor.videoPlays).reduce(
                    (total, plays) => total + plays,
                    0,
                  )}
                </td>
                <td>{formatDuration(visitor.totalTime)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function isAnalyticsResponse(value: unknown): value is AnalyticsResponse {
  return Boolean(
    value &&
      typeof value === "object" &&
      "events" in value &&
      Array.isArray(value.events) &&
      (!("visitorEmails" in value) ||
        value.visitorEmails === undefined ||
        (typeof value.visitorEmails === "object" &&
          value.visitorEmails !== null &&
          !Array.isArray(value.visitorEmails))),
  );
}

function getDateRange(
  dateRange: DateRange,
  customStart: string,
  customEnd: string,
) {
  if (dateRange === "custom" && (!customStart || !customEnd)) return null;

  const now = new Date();
  if (dateRange === "today") {
    return {
      start: localDayBoundary(now, false),
      end: localDayBoundary(now, true),
    };
  }

  if (dateRange === "week") {
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 6);
    return {
      start: localDayBoundary(weekStart, false),
      end: localDayBoundary(now, true),
    };
  }

  return {
    start: new Date(`${customStart}T00:00:00.000`),
    end: new Date(`${customEnd}T23:59:59.999`),
  };
}

function localDayBoundary(date: Date, endOfDay: boolean) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
      endOfDay ? 23 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 999 : 0,
  );
}

function formatTimestamp(timestamp: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(timestamp));
}

function formatTimeZoneName(timeZone: string) {
  try {
    const name = new Intl.DateTimeFormat(undefined, {
      timeZone,
      timeZoneName: "short",
    })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value;

    return name ? `${timeZone.replaceAll("_", " ")} (${name})` : timeZone;
  } catch {
    return "UTC";
  }
}

function formatDuration(seconds: number) {
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 60) return `${rounded}s`;
  const minutes = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return remainder > 0 ? `${minutes}m ${remainder}s` : `${minutes}m`;
}
