import type { AdminMediaAsset } from "./admin-media-storage";
import { createAdminMediaPath } from "./admin-media-path";
import { getUploadRules } from "./media-upload-validation";

type UploadProgress = (percentage: number) => void;

type MediaResponse = {
  media?: AdminMediaAsset;
  error?: string;
};

export async function loadAdminMedia(): Promise<AdminMediaAsset[]> {
  const response = await fetch("/api/admin/media", {
    cache: "no-store",
    credentials: "same-origin",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    media?: AdminMediaAsset[];
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error || "Media library could not be loaded.");
  }

  return Array.isArray(payload.media) ? payload.media : [];
}

export function uploadAdminMedia(
  file: File,
  onProgress: UploadProgress,
): Promise<AdminMediaAsset> {
  if (process.env.NEXT_PUBLIC_STORAGE_DRIVER === "vercel-blob") {
    return uploadDirectlyToBlob(file, onProgress);
  }

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const formData = new FormData();
    formData.set("file", file);

    request.open("POST", "/api/admin/media");
    request.responseType = "json";
    request.withCredentials = true;

    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    });

    request.addEventListener("load", () => {
      const payload = (request.response ?? {}) as MediaResponse;
      if (request.status >= 200 && request.status < 300 && payload.media) {
        onProgress(100);
        resolve(payload.media);
        return;
      }

      reject(new Error(payload.error || "Upload failed. Your draft was not changed."));
    });
    request.addEventListener("error", () => {
      reject(new Error("Upload failed. Check your connection and try again."));
    });
    request.addEventListener("abort", () => {
      reject(new Error("Upload cancelled. Your draft was not changed."));
    });

    request.send(formData);
  });
}

async function uploadDirectlyToBlob(
  file: File,
  onProgress: UploadProgress,
) {
  const rules = getUploadRules(file.type);
  if (!rules) throw new Error("Unsupported media type.");

  const pathname = createAdminMediaPath(file, rules.kind);
  const { upload } = await import("@vercel/blob/client");
  const blob = await upload(pathname, file, {
    access: "public",
    contentType: rules.contentType,
    handleUploadUrl: "/api/admin/media",
    clientPayload: JSON.stringify({ kind: rules.kind }),
    multipart: rules.kind === "video",
    onUploadProgress: ({ percentage }) => {
      onProgress(Math.min(99, Math.round(percentage)));
    },
  });

  const response = await fetch("/api/admin/media/finalize", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: rules.kind,
      originalName: file.name,
      pathname: blob.pathname,
      url: blob.url,
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as MediaResponse;

  if (!response.ok || !payload.media) {
    throw new Error(payload.error || "Upload could not be finalized.");
  }

  onProgress(100);
  return payload.media;
}
