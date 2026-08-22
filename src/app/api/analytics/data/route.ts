import {
  getVisitorEmails,
  readAnalyticsEventsRange,
} from "@/lib/analytics-utils";
import { requireAdmin } from "@/lib/admin";
import { NextRequest, NextResponse } from "next/server";

const MAX_RANGE_DAYS = 366;

export async function GET(request: NextRequest) {
  try {
    try {
      await requireAdmin();
    } catch {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const startDateStr = request.nextUrl.searchParams.get("startDate");
    const endDateStr = request.nextUrl.searchParams.get("endDate");

    if (!startDateStr || !endDateStr) {
      return NextResponse.json(
        { error: "Missing startDate or endDate" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);

    if (
      !Number.isFinite(startDate.getTime()) ||
      !Number.isFinite(endDate.getTime()) ||
      startDate > endDate
    ) {
      return NextResponse.json(
        { error: "Invalid date range" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const rangeDays =
      Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
    if (rangeDays > MAX_RANGE_DAYS) {
      return NextResponse.json(
        { error: `Date range cannot exceed ${MAX_RANGE_DAYS} days` },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const [events, visitorEmails] = await Promise.all([
      readAnalyticsEventsRange(startDate, endDate),
      getVisitorEmails(),
    ]);

    return NextResponse.json(
      {
        events,
        visitorEmails,
        range: {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[API] Failed to fetch analytics data:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics data" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
