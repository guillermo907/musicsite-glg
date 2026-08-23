import { NextResponse } from "next/server";
import { getStorageDriver } from "@/lib/storage-driver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { ok: true, storageDriver: getStorageDriver() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
