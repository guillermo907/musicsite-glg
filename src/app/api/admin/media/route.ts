import { NextRequest, NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { requireAdmin } from "@/lib/admin";
import {
  listAdminMedia,
  storeAdminMedia,
} from "@/lib/admin-media-storage";
import {
  isUploadFileLike,
  IMAGE_UPLOAD_CONTENT_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  MediaUploadValidationError,
  VIDEO_UPLOAD_CONTENT_TYPES,
  validateMediaUpload,
  type AdminMediaKind,
} from "@/lib/media-upload-validation";
import { isValidAdminMediaPath } from "@/lib/admin-media-path";
import { usesVercelBlobStorage } from "@/lib/storage-driver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAuthorizedAdmin())) {
    return jsonError("Unauthorized", 401);
  }

  try {
    return NextResponse.json(
      { media: await listAdminMedia() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[API] Failed to list admin media:", error);
    return jsonError("Media library could not be loaded. Please try again.", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAuthorizedAdmin())) {
    return jsonError("Unauthorized", 401);
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (usesVercelBlobStorage() && contentType.startsWith("application/json")) {
    return handleClientBlobUpload(request);
  }

  if (!contentType.startsWith("multipart/form-data")) {
    return jsonError("Upload media using multipart form data.", 415);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_UPLOAD_BYTES + 1024 * 1024) {
    return jsonError("The upload is larger than the 100 MB limit.", 413);
  }

  try {
    const formData = await request.formData();
    const files = formData.getAll("file");
    if (files.length !== 1 || !isUploadFileLike(files[0])) {
      return jsonError("Upload exactly one media file at a time.", 400);
    }

    const rawTitle = formData.get("title");
    const title = typeof rawTitle === "string" ? rawTitle : undefined;
    const upload = await validateMediaUpload(files[0], title);
    const media = await storeAdminMedia(upload);

    return NextResponse.json(
      { media },
      {
        status: 201,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (error) {
    if (error instanceof MediaUploadValidationError) {
      return jsonError(error.message, error.status);
    }

    console.error("[API] Failed to upload admin media:", error);
    return jsonError("Media could not be uploaded. Please try again.", 500);
  }
}

async function handleClientBlobUpload(request: NextRequest) {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = parseClientPayload(clientPayload);
        if (!payload || !isValidAdminMediaPath(pathname, payload.kind)) {
          throw new Error("Invalid media upload path.");
        }

        return {
          allowedContentTypes:
            payload.kind === "image"
              ? [...IMAGE_UPLOAD_CONTENT_TYPES]
              : [...VIDEO_UPLOAD_CONTENT_TYPES],
          maximumSizeInBytes:
            payload.kind === "image"
              ? MAX_IMAGE_UPLOAD_BYTES
              : MAX_VIDEO_UPLOAD_BYTES,
          addRandomSuffix: false,
          allowOverwrite: false,
          tokenPayload: JSON.stringify(payload),
        };
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[API] Failed to authorize direct media upload:", error);
    return jsonError("Media upload could not be authorized.", 400);
  }
}

function parseClientPayload(
  value: string | null,
): { kind: AdminMediaKind } | null {
  if (!value) return null;
  try {
    const payload: unknown = JSON.parse(value);
    if (
      payload &&
      typeof payload === "object" &&
      "kind" in payload &&
      (payload.kind === "image" || payload.kind === "video")
    ) {
      return { kind: payload.kind };
    }
  } catch {
    // Invalid payloads are rejected below.
  }
  return null;
}

async function isAuthorizedAdmin() {
  try {
    await requireAdmin();
    return true;
  } catch {
    return false;
  }
}

function jsonError(error: string, status: number) {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
