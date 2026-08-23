import { head } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import {
  registerAdminMedia,
  type AdminMediaAsset,
} from "@/lib/admin-media-storage";
import {
  isValidAdminMediaPath,
  parseAdminMediaPath,
} from "@/lib/admin-media-path";
import {
  getUploadRules,
  mediaExtensionMatches,
  mediaSignatureMatches,
  titleFromFilename,
  type AdminMediaKind,
} from "@/lib/media-upload-validation";
import { usesVercelBlobStorage } from "@/lib/storage-driver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return jsonError("Unauthorized", 401);
  }

  if (!usesVercelBlobStorage()) {
    return jsonError("Direct Blob uploads are not enabled for this deployment.", 404);
  }

  try {
    const body: unknown = await request.json();
    if (!isFinalizePayload(body)) return jsonError("Invalid media metadata.", 400);
    const pathname = body.pathname;

    if (!isValidAdminMediaPath(pathname, body.kind)) {
      return jsonError("Invalid media upload path.", 400);
    }

    const metadata = await head(pathname);
    const parsedPath = parseAdminMediaPath(pathname);
    const rules = getUploadRules(metadata.contentType);
    if (
      !parsedPath ||
      metadata.pathname !== pathname ||
      metadata.url !== body.url ||
      !rules ||
      rules.kind !== body.kind ||
      metadata.size <= 0 ||
      metadata.size > rules.maxBytes ||
      !mediaExtensionMatches(rules.contentType, parsedPath.filename)
    ) {
      throw new Error("Stored media metadata failed validation.");
    }

    const signatureResponse = await fetch(metadata.url, {
      cache: "no-store",
      headers: { Range: "bytes=0-31" },
    });
    if (!signatureResponse.ok) {
      throw new Error("Stored media could not be inspected.");
    }
    const reader = signatureResponse.body?.getReader();
    const firstChunk = reader ? await reader.read() : null;
    await reader?.cancel();
    const signature = firstChunk?.value?.slice(0, 32) ?? new Uint8Array();
    if (!mediaSignatureMatches(rules.contentType, signature)) {
      throw new Error("Stored media contents failed validation.");
    }

    const originalName = body.originalName.trim().slice(0, 255);
    const asset: AdminMediaAsset = {
      id: parsedPath.id,
      kind: body.kind,
      url: metadata.url,
      pathname,
      filename: parsedPath.filename,
      originalName,
      contentType: rules.contentType,
      size: metadata.size,
      title: titleFromFilename(originalName),
      uploadedAt: metadata.uploadedAt.toISOString(),
    };

    return NextResponse.json(
      { media: await registerAdminMedia(asset) },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[API] Failed to finalize admin media:", error);
    return jsonError("Media could not be verified. Please try again.", 400);
  }
}

function isFinalizePayload(
  value: unknown,
): value is {
  kind: AdminMediaKind;
  originalName: string;
  pathname: string;
  url: string;
} {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    (candidate.kind === "image" || candidate.kind === "video") &&
    typeof candidate.originalName === "string" &&
    candidate.originalName.trim().length > 0 &&
    typeof candidate.pathname === "string" &&
    typeof candidate.url === "string" &&
    candidate.url.startsWith("https://")
  );
}

function jsonError(error: string, status: number) {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
