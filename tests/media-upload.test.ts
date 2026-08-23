import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  listAdminMedia,
  storeAdminMedia,
} from "../src/lib/admin-media-storage";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MediaUploadValidationError,
  sanitizeMediaFilename,
  validateMediaUpload,
  type UploadFileLike,
} from "../src/lib/media-upload-validation";

function uploadFile(
  name: string,
  type: string,
  bytes: readonly number[],
  declaredSize = bytes.length,
): UploadFileLike {
  const buffer = Uint8Array.from(bytes);
  return {
    name,
    type,
    size: declaredSize,
    arrayBuffer: async () =>
      buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ) as ArrayBuffer,
  };
}

test("media validation accepts supported signatures and creates safe metadata", async () => {
  const jpeg = uploadFile(
    "Guillermo López — Noche.JPG",
    "image/jpeg",
    [0xff, 0xd8, 0xff, 0xdb],
  );
  const result = await validateMediaUpload(jpeg, "  Live   at midnight  ");

  assert.equal(result.kind, "image");
  assert.equal(result.extension, "jpg");
  assert.equal(result.title, "Live at midnight");
  assert.equal(sanitizeMediaFilename(jpeg.name), "guillermo-lopez-noche");
});

test("media validation rejects MIME/extension and signature mismatches", async () => {
  await assert.rejects(
    validateMediaUpload(
      uploadFile("not-an-image.png", "image/jpeg", [0xff, 0xd8, 0xff]),
    ),
    (error: unknown) =>
      error instanceof MediaUploadValidationError && error.status === 400,
  );

  await assert.rejects(
    validateMediaUpload(
      uploadFile("pretend.jpg", "image/jpeg", [0x6e, 0x6f, 0x70, 0x65]),
    ),
    /contents do not match/,
  );
});

test("media validation rejects oversized files before reading their body", async () => {
  let bodyRead = false;
  const oversized: UploadFileLike = {
    name: "oversized.jpg",
    type: "image/jpeg",
    size: MAX_IMAGE_UPLOAD_BYTES + 1,
    arrayBuffer: async () => {
      bodyRead = true;
      return new ArrayBuffer(0);
    },
  };

  await assert.rejects(
    validateMediaUpload(oversized),
    (error: unknown) =>
      error instanceof MediaUploadValidationError && error.status === 413,
  );
  assert.equal(bodyRead, false);
});

test("local media storage writes a public asset and durable library entry", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "guitar-media-upload-"));
  const publicDirectory = path.join(directory, "public");
  const libraryFile = path.join(directory, ".local", "media.json");
  const previousPublic = process.env.ADMIN_MEDIA_PUBLIC_DIR;
  const previousLibrary = process.env.ADMIN_MEDIA_LIBRARY_FILE;
  process.env.ADMIN_MEDIA_PUBLIC_DIR = publicDirectory;
  process.env.ADMIN_MEDIA_LIBRARY_FILE = libraryFile;

  try {
    const upload = await validateMediaUpload(
      uploadFile("New Portrait.jpeg", "image/jpeg", [0xff, 0xd8, 0xff, 0xdb]),
    );
    const asset = await storeAdminMedia(
      upload,
      new Date("2026-08-22T12:00:00.000Z"),
    );

    assert.equal(asset.kind, "image");
    assert.equal(asset.url, `/${asset.pathname}`);
    assert.match(
      asset.pathname,
      /^uploads\/images\/2026-08-22\/[a-f0-9-]+-new-portrait\.jpg$/,
    );
    assert.deepEqual(
      Array.from(await readFile(path.join(publicDirectory, asset.pathname))),
      [0xff, 0xd8, 0xff, 0xdb],
    );

    const media = await listAdminMedia();
    assert.equal(media.length, 1);
    assert.deepEqual(media[0], asset);
    assert.equal(JSON.parse(await readFile(libraryFile, "utf8")).version, 1);
  } finally {
    if (previousPublic === undefined) delete process.env.ADMIN_MEDIA_PUBLIC_DIR;
    else process.env.ADMIN_MEDIA_PUBLIC_DIR = previousPublic;
    if (previousLibrary === undefined) delete process.env.ADMIN_MEDIA_LIBRARY_FILE;
    else process.env.ADMIN_MEDIA_LIBRARY_FILE = previousLibrary;
    await rm(directory, { recursive: true, force: true });
  }
});

test("admin media endpoint is protected and keeps uploads outside site content", async () => {
  const [route, finalize, storage, content, dashboard, client] = await Promise.all([
    readFile("src/app/api/admin/media/route.ts", "utf8"),
    readFile("src/app/api/admin/media/finalize/route.ts", "utf8"),
    readFile("src/lib/admin-media-storage.ts", "utf8"),
    readFile("src/lib/content.ts", "utf8"),
    readFile("src/components/admin/admin-dashboard.tsx", "utf8"),
    readFile("src/lib/admin-media-client.ts", "utf8"),
  ]);

  assert.match(route, /await requireAdmin\(\)/);
  assert.match(route, /request\.formData\(\)/);
  assert.match(route, /files\.length !== 1/);
  assert.match(route, /validateMediaUpload/);
  assert.match(route, /storeAdminMedia/);
  assert.match(route, /handleUpload\(/);
  assert.match(route, /allowedContentTypes/);
  assert.match(route, /maximumSizeInBytes/);
  assert.match(finalize, /await requireAdmin\(\)/);
  assert.match(finalize, /mediaSignatureMatches/);
  assert.match(finalize, /registerAdminMedia/);
  assert.match(storage, /usesVercelBlobStorage/);
  assert.match(storage, /BLOB_READ_WRITE_TOKEN/);
  assert.match(storage, /admin-media\/library\.json/);
  assert.doesNotMatch(content, /admin-media\/library\.json/);
  assert.match(client, /new XMLHttpRequest\(\)/);
  assert.match(client, /formData\.set\("file", file\)/);
  assert.match(client, /@vercel\/blob\/client/);
  assert.match(client, /NEXT_PUBLIC_STORAGE_DRIVER === "vercel-blob"/);
  assert.match(client, /multipart: rules\.kind === "video"/);
  assert.match(client, /\/api\/admin\/media\/finalize/);

  assert.match(dashboard, /label="Upload performance"/);
  assert.match(dashboard, /label="Upload photograph"/);
  assert.match(dashboard, /successMessage="Uploaded\. Save content to publish this performance\."/);
  assert.match(dashboard, /successMessage="Uploaded to the library\. It is not on the homepage\."/);
  assert.match(dashboard, /videos: \[\s*\.\.\.current\.videos/);
  assert.match(dashboard, /\.\.\.spanishCopy\.videos/);
  assert.match(dashboard, /setUploadedMedia\(\(current\) => \[/);
  assert.doesNotMatch(
    dashboard.slice(
      dashboard.indexOf("function addUploadedPhoto"),
      dashboard.indexOf("function setUploadBusy"),
    ),
    /gallery:/,
  );
});
