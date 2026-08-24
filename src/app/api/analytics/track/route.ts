import { appendAnalyticsEvents, saveVisitorEmail } from "@/lib/analytics-utils";
import type { AnalyticsEvent } from "@/lib/analytics";
import { parseAnalyticsEvent } from "@/lib/analytics-validation";
import { getSiteContent } from "@/lib/content";

export async function POST(request: Request): Promise<Response> {
  try {
    const content = await getSiteContent();

    if (!content.analytics.trackingEnabled) {
      return Response.json(
        { ok: true, count: 0, disabled: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const body = await request.json();
    const { events } = body as { events: unknown };

    console.log(
      "[API] Received analytics request with events:",
      Array.isArray(events) ? events.length : 0,
    );

    if (!Array.isArray(events)) {
      console.log("[API] Events is not an array");
      return Response.json({ error: "Invalid events format" }, { status: 400 });
    }

    if (events.length > 100) {
      return Response.json(
        { error: "A maximum of 100 events can be submitted at once" },
        { status: 400 },
      );
    }

    const validatedEvents: AnalyticsEvent[] = events
      .map(parseAnalyticsEvent)
      .filter((event): event is AnalyticsEvent => event !== null);

    console.log("[API] Validated events:", validatedEvents.length);

    if (validatedEvents.length > 0) {
      console.log("[API] Appending events to analytics storage...");
      await appendAnalyticsEvents(validatedEvents);
      console.log("[API] Events appended successfully");

      for (const event of validatedEvents) {
        if (event.email) {
          await saveVisitorEmail(event.visitorId, event.email);
        }
      }
    }

    return Response.json({ ok: true, count: validatedEvents.length });
  } catch (error) {
    console.error("[API] Analytics tracking error:", error);
    return Response.json(
      { error: "Analytics storage is temporarily unavailable" },
      { status: 500 },
    );
  }
}
