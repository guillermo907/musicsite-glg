type JsonRecord = Record<string, unknown>;

export type AnalyticsResponse = {
  events: unknown[];
  visitorEmails: Record<string, string>;
};

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

/**
 * Normalizes the private analytics API response. Older PHP deployments encoded
 * an empty email map as [] instead of {}, so accepting that one legacy shape
 * keeps the dashboard usable while the backend update propagates.
 */
export function parseAnalyticsResponse(value: unknown): AnalyticsResponse | null {
  if (!isRecord(value) || !Array.isArray(value.events)) return null;

  const emailValue = value.visitorEmails;
  if (emailValue === undefined) {
    return { events: value.events, visitorEmails: {} };
  }
  if (Array.isArray(emailValue)) {
    return emailValue.length === 0
      ? { events: value.events, visitorEmails: {} }
      : null;
  }
  if (!isRecord(emailValue)) return null;

  const visitorEmails: Record<string, string> = {};
  for (const [visitorId, email] of Object.entries(emailValue)) {
    if (typeof email !== "string") return null;
    visitorEmails[visitorId] = email;
  }

  return { events: value.events, visitorEmails };
}
