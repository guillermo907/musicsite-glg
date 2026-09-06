import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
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

test("admin media endpoint is protected and keeps uploads outside site content", async () => {
  const [application, mediaRepository, content, dashboard, client, apiClient] = await Promise.all([
    readFile("hostgator/api/src/Application.php", "utf8"),
    readFile("hostgator/api/src/MediaRepository.php", "utf8"),
    readFile("src/lib/content.ts", "utf8"),
    readFile("src/components/admin/admin-dashboard.tsx", "utf8"),
    readFile("src/lib/admin-media-client.ts", "utf8"),
    readFile("src/lib/hostgator-api.ts", "utf8"),
  ]);

  assert.match(application, /\$this->adminMutation\(\)/);
  assert.match(application, /\/api\/admin\/media/);
  assert.match(application, /\$_FILES\['file'\]/);
  assert.match(mediaRepository, /finfo/);
  assert.match(mediaRepository, /move_uploaded_file/);
  assert.match(mediaRepository, /MAX_IMAGE_BYTES|IMAGE_MAX_BYTES|image_max_bytes/i);
  assert.match(mediaRepository, /MAX_VIDEO_BYTES|VIDEO_MAX_BYTES|video_max_bytes/i);
  assert.doesNotMatch(content, /admin-media\/library\.json/);
  assert.match(client, /uploadHostgatorMedia/);
  assert.match(apiClient, /new XMLHttpRequest\(\)/);
  assert.match(apiClient, /formData\.set\("file", file\)/);
  assert.match(apiClient, /X-CSRF-Token/);
  assert.match(apiClient, /\/admin\/media/);

  assert.match(dashboard, /label="Upload performance"/);
  assert.match(dashboard, /label="Upload photograph"/);
  assert.match(dashboard, /successMessage="Uploaded\. Save content to publish this performance\."/);
  assert.match(dashboard, /successMessage="Uploaded to the shared library\. It is not public yet\."/);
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
