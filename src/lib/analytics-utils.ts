import "server-only";

import path from "node:path";
import {
  BlobNotFoundError,
  BlobPreconditionFailedError,
  get,
  put,
} from "@vercel/blob";
import type { AnalyticsEvent } from "./analytics";
import {
  readLocalAnalyticsJson,
  writeLocalAnalyticsJson,
} from "./analytics-local-storage";
import { parseAnalyticsEvent } from "./analytics-validation";
import { usesVercelBlobStorage } from "./storage-driver";

type AnalyticsJsonDocument = {
  data: unknown;
  etag: string;
};

function getLocalAnalyticsDirectory() {
  const configuredDirectory = process.env.ANALYTICS_DATA_DIR?.trim();
  return configuredDirectory
    ? path.resolve(configuredDirectory)
    : path.join(process.cwd(), ".local");
}

async function readJsonBlob(
  pathname: string,
): Promise<AnalyticsJsonDocument | null> {
  if (!usesVercelBlobStorage()) {
    return readLocalAnalyticsJson(getLocalAnalyticsDirectory(), pathname);
  }

  try {
    const result = await get(pathname, { access: "public" });
    if (!result) return null;
    if (result.statusCode !== 200 || !result.stream) {
      throw new Error(`Unexpected analytics Blob response: ${result.statusCode}.`);
    }

    return {
      data: await new Response(result.stream).json(),
      etag: result.blob.etag,
    };
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
}

async function writeJsonBlob(
  pathname: string,
  data: unknown,
  previousDocument: AnalyticsJsonDocument | null,
) {
  if (!usesVercelBlobStorage()) {
    await writeLocalAnalyticsJson(getLocalAnalyticsDirectory(), pathname, data);
    return;
  }

  await put(pathname, JSON.stringify(data), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: Boolean(previousDocument),
    contentType: "application/json",
    ...(previousDocument ? { ifMatch: previousDocument.etag } : {}),
  });
}

export async function readAnalyticsEvents(
  date: Date,
): Promise<AnalyticsEvent[]> {
  const dateStr = date.toISOString().slice(0, 10);
  const result = await readJsonBlob(`analytics/events-${dateStr}.json`);

  if (result === null) return [];
  if (!Array.isArray(result.data)) {
    throw new Error(`Analytics blob for ${dateStr} is not an array.`);
  }

  return result.data
    .map(parseAnalyticsEvent)
    .filter((event): event is AnalyticsEvent => event !== null);
}

export async function readAnalyticsEventsRange(
  startDate: Date,
  endDate: Date,
): Promise<AnalyticsEvent[]> {
  const events: AnalyticsEvent[] = [];
  const current = new Date(
    Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth(),
      startDate.getUTCDate(),
    ),
  );
  const finalDay = new Date(
    Date.UTC(
      endDate.getUTCFullYear(),
      endDate.getUTCMonth(),
      endDate.getUTCDate(),
    ),
  );

  while (current <= finalDay) {
    const dayEvents = await readAnalyticsEvents(current);
    events.push(...dayEvents);
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return events.filter((event) => {
    const timestamp = Date.parse(event.timestamp);
    return timestamp >= startDate.getTime() && timestamp <= endDate.getTime();
  });
}

export async function appendAnalyticsEvents(
  events: AnalyticsEvent[],
): Promise<void> {
  if (events.length === 0) return;

  const eventsByDate = new Map<string, AnalyticsEvent[]>();
  for (const event of events) {
    const dateStr = event.timestamp.slice(0, 10);
    const dayEvents = eventsByDate.get(dateStr) ?? [];
    dayEvents.push(event);
    eventsByDate.set(dateStr, dayEvents);
  }

  await Promise.all(
    Array.from(eventsByDate, ([dateStr, dayEvents]) =>
      appendAnalyticsEventsForDate(dateStr, dayEvents),
    ),
  );
}

async function appendAnalyticsEventsForDate(
  dateStr: string,
  events: AnalyticsEvent[],
): Promise<void> {
  const key = `analytics/events-${dateStr}.json`;

  if (!usesVercelBlobStorage()) {
    await withLocalDocumentLock(key, async () => {
      const result = await readJsonBlob(key);
      const storedData = result?.data ?? [];
      if (!Array.isArray(storedData)) {
        throw new Error(`Analytics file for ${dateStr} is not an array.`);
      }
      const existing = storedData
        .map(parseAnalyticsEvent)
        .filter((event): event is AnalyticsEvent => event !== null);
      await writeJsonBlob(key, [...existing, ...events], result);
    });
    return;
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const result = await readJsonBlob(key);
    const storedData = result?.data ?? [];
    if (!Array.isArray(storedData)) {
      throw new Error(`Analytics blob for ${dateStr} is not an array.`);
    }

    const existing = storedData
      .map(parseAnalyticsEvent)
      .filter((event): event is AnalyticsEvent => event !== null);
    const merged = [...existing, ...events];

    try {
      await writeJsonBlob(key, merged, result);
      return;
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError) || attempt === 3) {
        throw error;
      }
    }
  }
}

export async function getVisitorEmails(): Promise<Record<string, string>> {
  const result = await readJsonBlob("analytics/visitor-emails.json");
  return typeof result?.data === "object" && result.data !== null
    ? (result.data as Record<string, string>)
    : {};
}

export async function saveVisitorEmail(
  visitorId: string,
  email: string,
): Promise<void> {
  if (!usesVercelBlobStorage()) {
    await withLocalDocumentLock("analytics/visitor-emails.json", async () => {
      await saveVisitorEmailDocument(visitorId, email);
    });
    return;
  }

  await saveVisitorEmailDocument(visitorId, email);
}

async function saveVisitorEmailDocument(visitorId: string, email: string) {
  try {
    const result = await readJsonBlob("analytics/visitor-emails.json");
    const existing =
      typeof result?.data === "object" && result.data !== null
        ? (result.data as Record<string, string>)
        : {};
    const updated = { ...existing, [visitorId]: email };

    await writeJsonBlob(
      "analytics/visitor-emails.json",
      updated,
      result,
    );
  } catch (error) {
    console.warn("[Analytics storage] Visitor email mapping was not saved:", error);
  }
}

const localDocumentQueues = new Map<string, Promise<void>>();

async function withLocalDocumentLock<T>(
  pathname: string,
  task: () => Promise<T>,
): Promise<T> {
  const previous = localDocumentQueues.get(pathname) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.then(() => current);
  localDocumentQueues.set(pathname, queued);

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (localDocumentQueues.get(pathname) === queued) {
      localDocumentQueues.delete(pathname);
    }
  }
}
