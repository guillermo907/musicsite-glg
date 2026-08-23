import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  BlobNotFoundError,
  BlobPreconditionFailedError,
  get,
  put,
} from "@vercel/blob";
import {
  sanitizeMediaFilename,
  type AdminMediaKind,
  type ValidatedMediaUpload,
} from "./media-upload-validation";
import { usesVercelBlobStorage } from "./storage-driver";

const MEDIA_LIBRARY_BLOB_PATH = "admin-media/library.json";
const MAX_LIBRARY_WRITE_ATTEMPTS = 4;

export type AdminMediaAsset = {
  id: string;
  kind: AdminMediaKind;
  url: string;
  pathname: string;
  filename: string;
  originalName: string;
  contentType: string;
  size: number;
  title: string;
  uploadedAt: string;
};

type MediaLibraryDocument = {
  assets: AdminMediaAsset[];
  etag: string | null;
};

export async function storeAdminMedia(
  upload: ValidatedMediaUpload,
  now = new Date(),
): Promise<AdminMediaAsset> {
  const id = randomUUID();
  const safeName = sanitizeMediaFilename(upload.originalName);
  const filename = `${id}-${safeName}.${upload.extension}`;
  const date = now.toISOString().slice(0, 10);
  const pathname = `uploads/${upload.kind}s/${date}/${filename}`;
  const url = usesVercelBlobStorage()
    ? await writeBlobAsset(pathname, upload)
    : await writeLocalAsset(pathname, upload.bytes);
  const asset: AdminMediaAsset = {
    id,
    kind: upload.kind,
    url,
    pathname,
    filename,
    originalName: upload.originalName,
    contentType: upload.contentType,
    size: upload.size,
    title: upload.title,
    uploadedAt: now.toISOString(),
  };

  return registerAdminMedia(asset);
}

export async function listAdminMedia(): Promise<AdminMediaAsset[]> {
  const document = await readMediaLibrary();
  return document.assets.map((asset) => ({ ...asset }));
}

export async function registerAdminMedia(asset: AdminMediaAsset) {
  if (!usesVercelBlobStorage()) {
    return withLocalLibraryLock(async () => {
      const current = await readMediaLibrary();
      const existing = current.assets.find(
        (candidate) =>
          candidate.id === asset.id || candidate.pathname === asset.pathname,
      );
      if (existing) return { ...existing };
      await writeMediaLibrary([...current.assets, asset], null);
      return { ...asset };
    });
  }

  for (let attempt = 0; attempt < MAX_LIBRARY_WRITE_ATTEMPTS; attempt += 1) {
    const current = await readMediaLibrary();
    const existing = current.assets.find(
      (candidate) =>
        candidate.id === asset.id || candidate.pathname === asset.pathname,
    );
    if (existing) return { ...existing };

    try {
      await writeMediaLibrary([...current.assets, asset], current.etag);
      return { ...asset };
    } catch (error) {
      if (
        usesVercelBlobStorage() &&
        error instanceof BlobPreconditionFailedError &&
        attempt < MAX_LIBRARY_WRITE_ATTEMPTS - 1
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Media library could not be updated.");
}

function getLocalPublicDirectory() {
  const configured = process.env.ADMIN_MEDIA_PUBLIC_DIR?.trim();
  return configured ? path.resolve(configured) : path.join(process.cwd(), "public");
}

function getLocalLibraryPath() {
  const configured = process.env.ADMIN_MEDIA_LIBRARY_FILE?.trim();
  return configured
    ? path.resolve(configured)
    : path.join(process.cwd(), ".local", "admin-media-library.json");
}

async function writeBlobAsset(
  pathname: string,
  upload: ValidatedMediaUpload,
) {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    throw new Error("BLOB_READ_WRITE_TOKEN is required for production media uploads.");
  }

  const result = await put(pathname, Buffer.from(upload.bytes), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: false,
    contentType: upload.contentType,
  });
  return result.url;
}

async function writeLocalAsset(pathname: string, bytes: Uint8Array) {
  const publicDirectory = getLocalPublicDirectory();
  const destination = path.resolve(publicDirectory, pathname);
  const relative = path.relative(publicDirectory, destination);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Media upload path must stay inside the public directory.");
  }

  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, bytes, { flag: "wx" });
  return `/${pathname}`;
}

async function readMediaLibrary(): Promise<MediaLibraryDocument> {
  if (!usesVercelBlobStorage()) {
    try {
      const raw = await fs.readFile(getLocalLibraryPath(), "utf8");
      return { assets: parseMediaLibrary(JSON.parse(raw)), etag: null };
    } catch (error) {
      if (isMissingFile(error)) return { assets: [], etag: null };
      throw error;
    }
  }

  try {
    const result = await get(MEDIA_LIBRARY_BLOB_PATH, { access: "public" });
    if (!result) return { assets: [], etag: null };
    if (result.statusCode !== 200 || !result.stream) {
      throw new Error(`Unexpected media library Blob response: ${result.statusCode}.`);
    }

    const value: unknown = await new Response(result.stream).json();
    return { assets: parseMediaLibrary(value), etag: result.blob.etag };
  } catch (error) {
    if (error instanceof BlobNotFoundError) return { assets: [], etag: null };
    throw error;
  }
}

async function writeMediaLibrary(assets: AdminMediaAsset[], etag: string | null) {
  const document = JSON.stringify({ version: 1, assets }, null, 2);

  if (usesVercelBlobStorage()) {
    await put(MEDIA_LIBRARY_BLOB_PATH, document, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: Boolean(etag),
      contentType: "application/json",
      ...(etag ? { ifMatch: etag } : {}),
    });
    return;
  }

  const libraryPath = getLocalLibraryPath();
  const temporaryPath = `${libraryPath}.${randomUUID()}.tmp`;
  await fs.mkdir(path.dirname(libraryPath), { recursive: true });
  await fs.writeFile(temporaryPath, `${document}\n`, "utf8");
  await fs.rename(temporaryPath, libraryPath);
}

function parseMediaLibrary(value: unknown): AdminMediaAsset[] {
  const candidate = isRecord(value) && Array.isArray(value.assets) ? value.assets : [];
  return candidate.filter(isAdminMediaAsset).map((asset) => ({ ...asset }));
}

function isAdminMediaAsset(value: unknown): value is AdminMediaAsset {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    (value.kind === "image" || value.kind === "video") &&
    typeof value.url === "string" &&
    typeof value.pathname === "string" &&
    typeof value.filename === "string" &&
    typeof value.originalName === "string" &&
    typeof value.contentType === "string" &&
    typeof value.size === "number" &&
    typeof value.title === "string" &&
    typeof value.uploadedAt === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isMissingFile(error: unknown) {
  return isRecord(error) && error.code === "ENOENT";
}

let localLibraryQueue = Promise.resolve();

async function withLocalLibraryLock<T>(task: () => Promise<T>): Promise<T> {
  const previous = localLibraryQueue;
  let release: () => void = () => undefined;
  localLibraryQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await task();
  } finally {
    release();
  }
}
