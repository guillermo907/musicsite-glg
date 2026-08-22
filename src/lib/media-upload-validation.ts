export type AdminMediaKind = "image" | "video";

export type ValidatedMediaUpload = {
  bytes: Uint8Array;
  extension: string;
  kind: AdminMediaKind;
  originalName: string;
  contentType: string;
  size: number;
  title: string;
};

type SupportedMedia = {
  extensions: readonly string[];
  kind: AdminMediaKind;
  maxBytes: number;
  signatureMatches: (bytes: Uint8Array) => boolean;
};

export const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;

const SUPPORTED_MEDIA: Record<string, SupportedMedia> = {
  "image/jpeg": {
    extensions: ["jpg", "jpeg"],
    kind: "image",
    maxBytes: MAX_IMAGE_UPLOAD_BYTES,
    signatureMatches: (bytes) =>
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff,
  },
  "image/png": {
    extensions: ["png"],
    kind: "image",
    maxBytes: MAX_IMAGE_UPLOAD_BYTES,
    signatureMatches: (bytes) =>
      matchesAscii(bytes, 1, "PNG") &&
      bytes[0] === 0x89 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  "image/webp": {
    extensions: ["webp"],
    kind: "image",
    maxBytes: MAX_IMAGE_UPLOAD_BYTES,
    signatureMatches: (bytes) =>
      matchesAscii(bytes, 0, "RIFF") && matchesAscii(bytes, 8, "WEBP"),
  },
  "image/avif": {
    extensions: ["avif"],
    kind: "image",
    maxBytes: MAX_IMAGE_UPLOAD_BYTES,
    signatureMatches: (bytes) =>
      matchesAscii(bytes, 4, "ftyp") &&
      ["avif", "avis"].includes(readAscii(bytes, 8, 4)),
  },
  "video/mp4": {
    extensions: ["mp4"],
    kind: "video",
    maxBytes: MAX_VIDEO_UPLOAD_BYTES,
    signatureMatches: (bytes) => matchesAscii(bytes, 4, "ftyp"),
  },
};

export const IMAGE_UPLOAD_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;
export const VIDEO_UPLOAD_CONTENT_TYPES = ["video/mp4"] as const;

export class MediaUploadValidationError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "MediaUploadValidationError";
    this.status = status;
  }
}

export type UploadFileLike = {
  arrayBuffer: () => Promise<ArrayBuffer>;
  name: string;
  size: number;
  type: string;
};

export function isUploadFileLike(value: unknown): value is UploadFileLike {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<UploadFileLike>;
  return (
    typeof candidate.arrayBuffer === "function" &&
    typeof candidate.name === "string" &&
    typeof candidate.size === "number" &&
    typeof candidate.type === "string"
  );
}

export async function validateMediaUpload(
  file: UploadFileLike,
  requestedTitle?: string,
): Promise<ValidatedMediaUpload> {
  const contentType = file.type.trim().toLowerCase().split(";", 1)[0];
  const media = SUPPORTED_MEDIA[contentType];

  if (!media) {
    throw new MediaUploadValidationError(
      "Unsupported file type. Upload JPG, PNG, WebP, AVIF, or MP4 media.",
      415,
    );
  }

  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    throw new MediaUploadValidationError("Choose a non-empty media file.");
  }

  if (file.size > media.maxBytes) {
    const limitMb = Math.floor(media.maxBytes / (1024 * 1024));
    throw new MediaUploadValidationError(
      `${media.kind === "image" ? "Images" : "Videos"} must be ${limitMb} MB or smaller.`,
      413,
    );
  }

  const extension = getFileExtension(file.name);
  if (!extension || !media.extensions.includes(extension)) {
    throw new MediaUploadValidationError(
      `The .${extension || "unknown"} extension does not match ${contentType}.`,
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength !== file.size) {
    throw new MediaUploadValidationError("The uploaded file was incomplete.");
  }

  if (!media.signatureMatches(bytes)) {
    throw new MediaUploadValidationError(
      "The file contents do not match its declared media type.",
    );
  }

  return {
    bytes,
    extension: canonicalExtension(contentType),
    kind: media.kind,
    originalName: file.name,
    contentType,
    size: file.size,
    title: normalizeTitle(requestedTitle) || titleFromFilename(file.name),
  };
}

export function getUploadRules(contentType: string) {
  const normalized = contentType.trim().toLowerCase().split(";", 1)[0];
  const media = SUPPORTED_MEDIA[normalized];
  return media
    ? {
        contentType: normalized,
        extensions: media.extensions,
        kind: media.kind,
        maxBytes: media.maxBytes,
      }
    : null;
}

export function mediaSignatureMatches(
  contentType: string,
  bytes: Uint8Array,
) {
  return SUPPORTED_MEDIA[contentType]?.signatureMatches(bytes) ?? false;
}

export function mediaExtensionMatches(contentType: string, filename: string) {
  const extension = getFileExtension(filename);
  return Boolean(
    extension && SUPPORTED_MEDIA[contentType]?.extensions.includes(extension),
  );
}

export function sanitizeMediaFilename(filename: string) {
  const stem = filename.replace(/\.[^.]*$/, "");
  const sanitized = stem
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");

  return sanitized || "media";
}

function canonicalExtension(contentType: string) {
  if (contentType === "image/jpeg") return "jpg";
  return SUPPORTED_MEDIA[contentType]?.extensions[0] ?? "bin";
}

function getFileExtension(filename: string) {
  const lastDot = filename.lastIndexOf(".");
  return lastDot > -1 ? filename.slice(lastDot + 1).toLowerCase() : "";
}

function normalizeTitle(value?: string) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 120) : "";
}

export function titleFromFilename(filename: string) {
  const title = filename
    .replace(/\.[^.]*$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

  return title || "Uploaded media";
}

function matchesAscii(bytes: Uint8Array, offset: number, expected: string) {
  return readAscii(bytes, offset, expected.length) === expected;
}

function readAscii(bytes: Uint8Array, offset: number, length: number) {
  if (bytes.length < offset + length) return "";
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}
